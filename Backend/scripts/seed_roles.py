"""Run from the Backend folder: python -m scripts.seed_roles"""
from app import create_app
from app.models.roles import seed_roles

with create_app().app_context():
    seed_roles()
    print("Default roles and permissions are ready.")
