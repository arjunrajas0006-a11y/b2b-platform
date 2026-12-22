"""One-time password reset links. Only a hash of each token is stored."""
from datetime import timedelta
from hashlib import sha256
from secrets import token_urlsafe

from flask import current_app

from app.extensions import db
from app.models.base import utcnow
from app.models.user import PasswordResetToken
from app.utils.mailer import send_email


def _hash(token):
    return sha256(token.encode()).hexdigest()


def create_password_reset_token(user):
    """Replace any earlier link. The caller commits, then calls send_password_reset_email."""
    now = utcnow()
    PasswordResetToken.query.filter_by(user_id=user.id, used_at=None).update({"used_at": now})
    token = token_urlsafe(40)
    minutes = current_app.config["PASSWORD_RESET_EXPIRY_MINUTES"]
    db.session.add(PasswordResetToken(
        user_id=user.id, token_hash=_hash(token), expires_at=now + timedelta(minutes=minutes)
    ))
    return token


def send_password_reset_email(user, token):
    app_name = current_app.config["APP_NAME"]
    link = f"{current_app.config['FRONTEND_ORIGINS'][0]}/reset-password?token={token}"
    send_email(
        user.email,
        f"Reset your {app_name} password",
        f"Hello {user.name},\n\nOpen this link within {current_app.config['PASSWORD_RESET_EXPIRY_MINUTES']} "
        f"minutes to choose a new password:\n\n{link}\n\n"
        f"If you did not ask for this, you can ignore this email.\n\n{app_name}",
    )


def consume_password_reset_token(token):
    """Mark the token used and return its user, or None when it is invalid. The caller commits."""
    record = PasswordResetToken.query.filter_by(token_hash=_hash(token), used_at=None).with_for_update().first()
    if not record or record.expires_at < utcnow() or not record.user.is_active:
        return None
    record.used_at = utcnow()
    return record.user
