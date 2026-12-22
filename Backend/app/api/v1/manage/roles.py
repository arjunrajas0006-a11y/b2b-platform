from flask import Blueprint

from app.extensions import db
from app.models.roles import PERMISSIONS, SUPER_ADMIN, Role
from app.utils import audit
from app.utils.decorators import permission_required
from app.utils.responses import failure, success
from app.utils.validators import json_body

bp = Blueprint("roles", __name__, url_prefix="/roles")


@bp.get("")
@permission_required("users.view")
def list_roles():
    return success({
        "roles": [role.to_dict() for role in Role.query.order_by(Role.id).all()],
        "permissions": [{"code": code, "description": text} for code, text in PERMISSIONS.items()],
    })


@bp.put("/<int:role_id>/permissions")
@permission_required("roles.manage")
def update_permissions(role_id):
    role = Role.query.filter_by(id=role_id).with_for_update().first_or_404()
    if role.name == SUPER_ADMIN:
        return failure("The permissions of the super admin role cannot be changed", 409)
    codes = json_body().get("permissions")
    if not isinstance(codes, list) or not all(isinstance(c, str) and c in PERMISSIONS for c in codes):
        return failure("Unknown permission", 400)
    before = sorted(role.permission_codes)
    role.set_permissions(codes)
    audit.record("role.permissions_changed", "role", role.id, role=role.name, before=before, after=sorted(set(codes)))
    db.session.commit()
    return success(role.to_dict(), "Permissions updated")
