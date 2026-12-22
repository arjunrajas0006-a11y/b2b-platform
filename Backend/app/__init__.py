import logging

from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

from .config import Config
from .extensions import cors, db, jwt, limiter, mail, migrate
from .utils.errors import RuleError
from .utils.responses import failure


def create_app(config_object=Config):
    app = Flask(__name__)
    app.config.from_object(config_object)
    _check_config(app)
    app.logger.setLevel(logging.INFO)

    if app.config["TRUSTED_PROXIES"]:
        count = app.config["TRUSTED_PROXIES"]
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=count, x_proto=count)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    limiter.init_app(app)
    mail.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["FRONTEND_ORIGINS"]}})

    from . import models  # noqa: F401
    from .api import api_bp

    app.register_blueprint(api_bp)
    _register_jwt_handlers()
    _register_error_handlers(app)

    @app.get("/")
    def index():
        return jsonify({"success": True, "message": f"{app.config['APP_NAME']} API is running. The website has its own address."})

    @app.get("/api/v1/health")
    def health():
        return jsonify({"success": True, "service": "b2b-platform-api"})

    return app


def _check_config(app):
    """Refuse to start with missing secrets instead of silently falling back to known defaults."""
    for name in ("SECRET_KEY", "JWT_SECRET_KEY"):
        if len(app.config[name] or "") < 32:
            raise RuntimeError(f"{name} must be set to at least 32 characters in Backend/.env")
    if not app.config["SQLALCHEMY_DATABASE_URI"]:
        raise RuntimeError("DATABASE_URL must be set in Backend/.env")
    # Without a mail server, verification codes are logged. That is only acceptable in development.
    if app.config["APP_ENV"] != "development" and not app.config["MAIL_SERVER"]:
        raise RuntimeError("MAIL_SERVER is required outside development")


def _register_jwt_handlers():
    from .models import TokenBlocklist, User

    @jwt.token_in_blocklist_loader
    def is_token_revoked(_header, payload):
        if TokenBlocklist.query.filter_by(jti=payload["jti"]).first():
            return True
        user = db.session.get(User, int(payload["sub"]))
        return user is None or not user.is_active or payload.get("token_version") != user.token_version

    def expired(*_):
        return jsonify({"success": False, "message": "Session expired. Please log in again."}), 401

    jwt.revoked_token_loader(expired)
    jwt.expired_token_loader(expired)
    jwt.invalid_token_loader(expired)
    jwt.unauthorized_loader(
        lambda _reason: (jsonify({"success": False, "message": "Please log in to continue."}), 401)
    )


def _register_error_handlers(app):
    messages = {
        404: "Resource not found",
        413: f"The file is too large. The limit is {app.config['MAX_UPLOAD_MB']} MB.",
        429: "Too many attempts. Please wait a little and try again.",
    }

    @app.errorhandler(RuleError)
    def rule_error(error):
        db.session.rollback()
        return failure(error.message, error.status, error.errors)

    @app.errorhandler(HTTPException)
    def http_error(error):
        message = messages.get(error.code, error.description)
        return jsonify({"success": False, "message": message}), error.code

    @app.errorhandler(Exception)
    def unexpected_error(error):
        db.session.rollback()
        app.logger.exception("Unhandled error", exc_info=error)
        return jsonify({"success": False, "message": "Something went wrong. Please try again."}), 500
