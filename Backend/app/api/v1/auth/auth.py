from datetime import datetime, timedelta, timezone

from flask import Blueprint, g
from flask_jwt_extended import create_access_token, get_jwt
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db, limiter
from app.models.base import utcnow
from app.models.roles import CUSTOMER, SUPPLIER, Role
from app.models.user import TokenBlocklist, User
from app.utils import audit
from app.utils.decorators import login_required
from app.utils.email_verification import can_send_code, check_code, create_code, send_code
from app.utils.password_reset import (
    consume_password_reset_token,
    create_password_reset_token,
    send_password_reset_email,
)
from app.utils.responses import failure, success
from app.utils.validators import clean_email, clean_person, clean_text, json_body, password_error

bp = Blueprint("auth", __name__)

MAX_FAILED_LOGINS = 5
LOCK_MINUTES = 15
# Checked for unknown emails, so response time does not reveal which emails are registered.
_DUMMY_HASH = generate_password_hash("not-a-real-password")


def _check_credentials(data):
    """Return (user, None) or (None, error response). Repeated wrong passwords lock the account."""
    email = clean_email(data.get("email"))
    password = data.get("password")
    if not email or not isinstance(password, str) or not password:
        return None, failure("Valid email and password are required", 400)

    user = User.query.filter_by(email=email).with_for_update().first()
    if user is None:
        check_password_hash(_DUMMY_HASH, password)
        return None, failure("Invalid email or password", 401)
    if user.locked_until and user.locked_until > utcnow():
        return None, failure("Too many failed attempts. Please try again in 15 minutes.", 429)
    if not user.check_password(password):
        user.failed_logins += 1
        if user.failed_logins >= MAX_FAILED_LOGINS:
            user.failed_logins = 0
            user.locked_until = utcnow() + timedelta(minutes=LOCK_MINUTES)
            audit.record("user.locked", "user", user.id, actor=user)
        db.session.commit()
        return None, failure("Invalid email or password", 401)
    if not user.is_active:
        return None, failure("This account has been deactivated. Please contact support.", 403)
    user.failed_logins = 0
    user.locked_until = None
    return user, None


def _login_response(user, message):
    token = create_access_token(
        identity=str(user.id), additional_claims={"token_version": user.token_version}
    )
    return success({"access_token": token, "token_type": "Bearer", "user": user.to_dict()}, message)


@bp.post("/register")
@limiter.limit("20 per hour")
def register():
    data = json_body()
    errors = {}
    name, mobile = clean_person(data, errors)
    if not mobile and "mobile" not in errors:
        errors["mobile"] = "Mobile number is required"
    email = clean_email(data.get("email"))
    if not email:
        errors["email"] = "Enter a valid email address"
    if error := password_error(data.get("password")):
        errors["password"] = error
    if data.get("role") not in (CUSTOMER, SUPPLIER):
        errors["role"] = "Choose customer or supplier"
    if errors:
        return failure("Please correct the highlighted fields", 400, errors)

    taken = failure("An account with this email already exists. Please log in.", 409)
    user = User.query.filter_by(email=email).with_for_update().first()
    if user:
        # An unverified sign-up proves nothing about the mailbox, so its real owner may start again.
        if user.email_verified_at or not user.is_active:
            return taken
        if not can_send_code(user):
            return failure("A code was sent recently. Please wait a minute before trying again.", 429)
    else:
        user = User(email=email)
        db.session.add(user)

    user.name, user.mobile = name, mobile
    user.set_password(data["password"])
    user.roles = [Role.query.filter_by(name=data["role"]).one()]
    try:
        db.session.flush()
    except IntegrityError:  # the same email was registered at the same moment
        db.session.rollback()
        return taken
    code = create_code(user)
    audit.record("user.registered", "user", user.id, actor=user, role=data["role"])
    db.session.commit()
    send_code(user, code)
    return success({"email": email}, "Account created. Enter the code we sent to your email.", 201)


@bp.post("/verify-email")
@limiter.limit("20 per hour")
def verify_email():
    """Needs the password as well as the code, so nobody can activate a password they did not choose."""
    data = json_body()
    user, error = _check_credentials(data)
    if error:
        return error
    if not user.email_verified_at:
        if not check_code(user, clean_text(data.get("code"))):
            db.session.commit()
            return failure("This code is not correct or has expired", 400)
        user.email_verified_at = utcnow()
        audit.record("user.email_verified", "user", user.id, actor=user)
    db.session.commit()
    return _login_response(user, "Email verified")


@bp.post("/resend-code")
@limiter.limit("20 per hour")
def resend_code():
    user, error = _check_credentials(json_body())
    if error:
        return error
    if user.email_verified_at:
        return failure("This email is already verified. Please log in.", 409)
    if not can_send_code(user):
        return failure("Please wait a minute before asking for another code.", 429)
    code = create_code(user)
    db.session.commit()
    send_code(user, code)
    return success(None, "A new code has been sent")


@bp.post("/login")
@limiter.limit("20 per minute")
def login():
    user, error = _check_credentials(json_body())
    if error:
        return error
    db.session.commit()
    if not user.email_verified_at:
        return failure("Please verify your email to continue", 403, code="email_not_verified")
    return _login_response(user, "Login successful")


@bp.post("/logout")
@login_required
def logout():
    claims = get_jwt()
    now = datetime.now(timezone.utc)
    TokenBlocklist.query.filter(TokenBlocklist.expires_at < now).delete()
    # Several clicks can send the same logout at the same time; only the first one adds the row.
    db.session.execute(insert(TokenBlocklist).values(
        jti=claims["jti"],
        user_id=g.current_user.id,
        expires_at=datetime.fromtimestamp(claims["exp"], tz=timezone.utc),
    ).on_conflict_do_nothing(index_elements=["jti"]))
    db.session.commit()
    return success(None, "Logout successful")


@bp.get("/me")
@login_required
def me():
    return success(g.current_user.to_dict())


@bp.post("/forgot-password")
@limiter.limit("5 per hour")
def forgot_password():
    """Request a password reset without revealing whether the account exists."""
    email = clean_email(json_body().get("email"))
    if not email:
        return failure("Please provide a valid email address", 400)
    user = User.query.filter_by(email=email, is_active=True).first()
    if user:
        token = create_password_reset_token(user)
        db.session.commit()
        send_password_reset_email(user, token)
    return success(None, "If an active account exists for that email, a reset link has been sent.")


@bp.post("/reset-password")
@limiter.limit("10 per hour")
def reset_password():
    data = json_body()
    if error := password_error(data.get("new_password")):
        return failure(error, 400)
    user = consume_password_reset_token(clean_text(data.get("token")))
    if not user:
        return failure("This reset link is not valid or has expired. Please request a new one.", 400)
    user.set_password(data["new_password"])
    user.token_version += 1  # sign out everywhere
    user.failed_logins = 0
    user.locked_until = None
    user.email_verified_at = user.email_verified_at or utcnow()  # opening the link proves the mailbox
    audit.record("user.password_reset", "user", user.id, actor=user)
    db.session.commit()
    return success(None, "Password reset successfully. Please log in with your new password.")
