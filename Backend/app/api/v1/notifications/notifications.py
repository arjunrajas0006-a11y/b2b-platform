from flask import Blueprint, g

from app.extensions import db
from app.models.base import utcnow
from app.models.notification import Notification
from app.utils.decorators import login_required
from app.utils.responses import success

bp = Blueprint("notifications", __name__)


def _mine():
    return Notification.query.filter_by(user_id=g.current_user.id)


@bp.get("")
@login_required
def list_notifications():
    latest = _mine().order_by(Notification.id.desc()).limit(20)
    unread = _mine().filter(Notification.read_at.is_(None)).count()
    return success([item.to_dict() for item in latest], meta={"unread": unread})


@bp.post("/read")
@login_required
def mark_read():
    _mine().filter(Notification.read_at.is_(None)).update({"read_at": utcnow()})
    db.session.commit()
    return success(None, "Notifications marked as read")
