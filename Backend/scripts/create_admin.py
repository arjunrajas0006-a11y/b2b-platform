"""Run from the Backend folder: python -m scripts.create_admin admin@example.com "Admin Name"

The password is asked for, so it does not end up in the shell history.
"""
import sys
from getpass import getpass

from app import create_app
from app.extensions import db
from app.models.base import utcnow
from app.models.roles import SUPER_ADMIN, Role
from app.models.user import User
from app.utils import audit
from app.utils.validators import clean_email, password_error

if len(sys.argv) < 2:
    raise SystemExit('Usage: python -m scripts.create_admin admin@example.com "Admin Name"')
email = clean_email(sys.argv[1])
if not email:
    raise SystemExit("That email address is not valid")
name = sys.argv[2] if len(sys.argv) > 2 else "Super Admin"

with create_app().app_context():
    role = Role.query.filter_by(name=SUPER_ADMIN).first()
    if not role:
        raise SystemExit("Run python -m scripts.seed_roles first")
    if User.query.filter_by(email=email).first():
        raise SystemExit("That email already exists")
    password = getpass("Password (10+ characters): ")
    error = password_error(password)
    if error:
        raise SystemExit(error)
    if getpass("Repeat password: ") != password:
        raise SystemExit("The passwords do not match")
    user = User(name=name, email=email, email_verified_at=utcnow(), roles=[role])
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    audit.record("user.created", "user", user.id, role=SUPER_ADMIN, source="create_admin script")
    db.session.commit()
    print(f"Created super admin: {email}")
