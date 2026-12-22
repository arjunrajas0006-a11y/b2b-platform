from functools import wraps

from flask import g
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models.user import User
from app.utils.responses import failure


def login_required(fn):
    """Authenticate the request. Revoked, stale and inactive accounts are rejected in app/__init__.py."""
    @wraps(fn)
    @jwt_required()
    def wrapped(*args, **kwargs):
        g.current_user = db.session.get(User, int(get_jwt_identity()))
        return fn(*args, **kwargs)
    return wrapped


def permission_required(permission):
    """Authenticate the request and require one permission through any of the user's roles."""
    def decorator(fn):
        @wraps(fn)
        @login_required
        def wrapped(*args, **kwargs):
            if permission not in g.current_user.permissions:
                return failure("You do not have permission to access this resource", 403)
            return fn(*args, **kwargs)
        return wrapped
    return decorator
