from flask import Blueprint

from app.api.v1.manage.audit_logs import bp as audit_logs_bp
from app.api.v1.manage.roles import bp as roles_bp
from app.api.v1.manage.users import bp as users_bp
from app.api.v1.manage.verifications import bp as verifications_bp

bp = Blueprint("manage", __name__)
for child in (users_bp, roles_bp, verifications_bp, audit_logs_bp):
    bp.register_blueprint(child)
