from flask import Blueprint, g

from app.extensions import db, limiter
from app.utils import audit
from app.utils.cloudinary_utils import remove_profile_photo, save_profile_photo
from app.utils.decorators import login_required
from app.utils.responses import failure, success
from app.utils.validators import clean_person, json_body, password_error

bp = Blueprint("user", __name__)


@bp.get("/profile")
@login_required
def profile():
    return success(g.current_user.to_dict())


@bp.put("/profile")
@login_required
def update_profile():
    errors = {}
    name, mobile = clean_person(json_body(), errors)
    if errors:
        return failure("Please correct the highlighted fields", 400, errors)
    g.current_user.name, g.current_user.mobile = name, mobile
    db.session.commit()
    return success(g.current_user.to_dict(), "Profile updated successfully")


@bp.put("/profile/photo")
@login_required
@limiter.limit("30 per hour")
def set_photo():
    save_profile_photo(g.current_user)
    return success(g.current_user.to_dict(), "Profile photo saved")


@bp.delete("/profile/photo")
@login_required
def delete_photo():
    remove_profile_photo(g.current_user)
    return success(g.current_user.to_dict(), "Profile photo removed")


@bp.post("/change-password")
@login_required
@limiter.limit("10 per hour")
def change_password():
    data = json_body()
    user = g.current_user
    current = data.get("current_password")
    if not isinstance(current, str) or not user.check_password(current):
        return failure("Current password is incorrect", 400)
    if error := password_error(data.get("new_password")):
        return failure(error, 400)
    user.set_password(data["new_password"])
    user.token_version += 1
    audit.record("user.password_changed", "user", user.id)
    db.session.commit()
    return success(None, "Password changed. Please log in again.")
