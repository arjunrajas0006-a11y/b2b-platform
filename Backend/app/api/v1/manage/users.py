from flask import Blueprint, g, request
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models.base import utcnow
from app.models.roles import PRIVILEGED_ROLES, Role
from app.models.user import User
from app.utils import audit
from app.utils.decorators import permission_required
from app.utils.pagination import paginate_query, search_term
from app.utils.responses import failure, success
from app.utils.validators import clean_email, clean_person, json_body, password_error

bp = Blueprint("users", __name__, url_prefix="/users")


def _may_manage(*role_names):
    return not PRIVILEGED_ROLES.intersection(role_names) or "admins.manage" in g.current_user.permissions


def _find_role(name):
    return Role.query.filter_by(name=name).first() if isinstance(name, str) else None


@bp.get("")
@permission_required("users.view")
def list_users():
    query = User.query
    if term := search_term():
        query = query.filter(or_(
            User.name.ilike(f"%{term}%", escape="\\"), User.email.ilike(f"%{term}%", escape="\\")
        ))
    if role := request.args.get("role"):
        query = query.filter(User.roles.any(Role.name == role))
    items, meta = paginate_query(query.order_by(User.id.desc()))
    return success([item.to_dict() for item in items], meta=meta)


@bp.post("")
@permission_required("users.manage")
def create_user():
    data = json_body()
    errors = {}
    name, mobile = clean_person(data, errors)
    email = clean_email(data.get("email"))
    if not email:
        errors["email"] = "Enter a valid email address"
    if error := password_error(data.get("password")):
        errors["password"] = error
    role = _find_role(data.get("role"))
    if not role:
        errors["role"] = "Choose a role"
    if errors:
        return failure("Please correct the highlighted fields", 400, errors)
    if not _may_manage(role.name):
        return failure("Only a super admin can create admin accounts", 403)

    user = User(name=name, email=email, mobile=mobile, roles=[role], email_verified_at=utcnow())
    user.set_password(data["password"])
    db.session.add(user)
    try:
        db.session.flush()
    except IntegrityError:
        db.session.rollback()
        return failure("Email is already in use", 409, {"email": "Email is already in use"})
    audit.record("user.created", "user", user.id, role=role.name)
    db.session.commit()
    return success(user.to_dict(), "User created", 201)


@bp.put("/<int:user_id>")
@permission_required("users.manage")
def update_user(user_id):
    user = User.query.filter_by(id=user_id).with_for_update().first_or_404()
    data = json_body()
    errors = {}
    name, mobile = clean_person(data, errors)
    role = _find_role(data.get("role"))
    if not role:
        errors["role"] = "Choose a role"
    is_active = data.get("is_active")
    if not isinstance(is_active, bool):
        errors["is_active"] = "Must be true or false"
    if errors:
        return failure("Please correct the highlighted fields", 400, errors)
    if not _may_manage(role.name, *user.role_names):
        return failure("Only a super admin can change admin accounts", 403)

    role_changed = user.role_names != [role.name]
    active_changed = user.is_active != is_active
    if user.id == g.current_user.id and (role_changed or active_changed):
        return failure("You cannot change your own role or deactivate yourself", 409)

    user.name, user.mobile = name, mobile
    if role_changed:
        audit.record("user.role_changed", "user", user.id, before=user.role_names, after=role.name)
        user.roles = [role]
    if active_changed:
        audit.record("user.activated" if is_active else "user.deactivated", "user", user.id)
        user.is_active = is_active
        user.token_version += 1
    db.session.commit()
    return success(user.to_dict(), "User updated")
