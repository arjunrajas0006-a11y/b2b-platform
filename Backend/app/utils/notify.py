"""In-app notifications with an email copy. Call commit() instead of db.session.commit() to send the emails."""
from flask import current_app, g

from app.extensions import db
from app.models.notification import Notification
from app.models.roles import Role, RolePermission
from app.models.user import User
from app.utils.mailer import send_email


def notify_business(business, text, link, email=True):
    for member in business.members:
        db.session.add(Notification(user_id=member.user_id, text=text, link=link))
        if email:
            g.setdefault("emails", []).append((member.user.email, member.user.name, text, link))


def notify_staff(permission, text, link):
    """In-app only: staff work from their queues."""
    staff = User.query.filter(
        User.is_active, User.roles.any(Role.grants.any(RolePermission.permission == permission))
    )
    for user in staff:
        db.session.add(Notification(user_id=user.id, text=text, link=link))


def commit():
    db.session.commit()
    app_name, site = current_app.config["APP_NAME"], current_app.config["FRONTEND_ORIGINS"][0]
    for email, name, text, link in g.pop("emails", []):
        send_email(email, f"{app_name}: {text}", f"Hello {name},\n\n{text}\n\nOpen it here: {site}{link}\n\n{app_name}")
