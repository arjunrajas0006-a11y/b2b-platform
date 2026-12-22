"""Six-digit email verification codes."""
import hmac
from datetime import timedelta
from secrets import randbelow

from flask import current_app

from app.extensions import db
from app.models.base import utcnow
from app.models.user import EmailVerificationCode
from app.utils.mailer import send_email

RESEND_SECONDS = 60
MAX_CODES_PER_HOUR = 5
MAX_ATTEMPTS = 5


def _hash(user_id, code):
    # Keyed: a plain hash of six digits could be reversed instantly from a leaked database.
    key = current_app.config["SECRET_KEY"].encode()
    return hmac.new(key, f"verify-email:{user_id}:{code}".encode(), "sha256").hexdigest()


def can_send_code(user):
    now = utcnow()
    recent = EmailVerificationCode.query.filter(
        EmailVerificationCode.user_id == user.id, EmailVerificationCode.created_at > now - timedelta(hours=1)
    ).order_by(EmailVerificationCode.id.desc()).all()
    if not recent:
        return True
    return len(recent) < MAX_CODES_PER_HOUR and recent[0].created_at < now - timedelta(seconds=RESEND_SECONDS)


def create_code(user):
    """Replace any earlier code. The caller commits, then calls send_code."""
    now = utcnow()
    EmailVerificationCode.query.filter_by(user_id=user.id, used_at=None).update({"used_at": now})
    code = f"{randbelow(1_000_000):06d}"
    minutes = current_app.config["VERIFICATION_CODE_MINUTES"]
    db.session.add(EmailVerificationCode(
        user_id=user.id, code_hash=_hash(user.id, code), created_at=now, expires_at=now + timedelta(minutes=minutes)
    ))
    return code


def send_code(user, code):
    app_name = current_app.config["APP_NAME"]
    send_email(
        user.email,
        f"{code} is your {app_name} verification code",
        f"Hello {user.name},\n\nYour verification code is {code}. It expires in "
        f"{current_app.config['VERIFICATION_CODE_MINUTES']} minutes.\n\n"
        f"If you did not create an account, you can ignore this email.\n\n{app_name}",
    )


def check_code(user, code):
    """Return True when the code is correct. Failed attempts are counted; the caller commits."""
    record = EmailVerificationCode.query.filter_by(user_id=user.id, used_at=None).order_by(
        EmailVerificationCode.id.desc()
    ).with_for_update().first()
    if not record or record.expires_at < utcnow() or record.attempts >= MAX_ATTEMPTS:
        return False
    if not hmac.compare_digest(record.code_hash, _hash(user.id, code)):
        record.attempts += 1
        return False
    record.used_at = utcnow()
    return True
