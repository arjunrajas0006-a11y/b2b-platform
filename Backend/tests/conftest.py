"""Tests run against a real PostgreSQL database whose name ends in "_test". All its data is erased.

Set TEST_DATABASE_URL to use another server.
"""
import os
import re

import pytest
from flask_migrate import upgrade
from sqlalchemy.engine import make_url


from app import create_app
from app.config import Config
from app.extensions import db, limiter, mail
from app.models.base import utcnow
from app.models.roles import Role, seed_roles
from app.models.user import User

URL = os.getenv("TEST_DATABASE_URL", "postgresql+psycopg://postgres@localhost:5432/b2b_platform_test")
PASSWORD = "correct-horse-battery"
PDF = b"%PDF-1.4 test"


class TestConfig(Config):
    TESTING = True
    APP_ENV = "development"
    SECRET_KEY = "test-secret-key-that-is-long-enough-000"
    JWT_SECRET_KEY = "test-jwt-secret-that-is-long-enough-000"
    SQLALCHEMY_DATABASE_URI = URL
    MAIL_SERVER = ""
    MAIL_DEFAULT_SENDER = "no-reply@example.com"
    # Fake, so a test can never reach the real Cloudinary account.
    CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, CLOUDINARY_FOLDER = "test", "key", "secret", "tests"
    RATELIMIT_STORAGE_URI = "memory://"


@pytest.fixture(scope="session")
def app(tmp_path_factory):
    assert make_url(URL).database.endswith("_test"), "Refusing to erase a database not ending in _test"
    TestConfig.UPLOAD_FOLDER = str(tmp_path_factory.mktemp("uploads"))
    app = create_app(TestConfig)
    with app.app_context():
        upgrade()  # builds the schema through the real migrations
    return app


@pytest.fixture(autouse=True)
def clean(app):
    limiter.enabled = False
    with app.app_context():
        tables = ", ".join(t.name for t in db.metadata.sorted_tables)
        db.session.execute(db.text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
        db.session.commit()
        seed_roles()


@pytest.fixture
def outbox(app):
    with app.app_context(), mail.record_messages() as messages:
        yield messages


class Api:
    """Small client: api.as_(token).post(path, json) returns (status, body)."""

    def __init__(self, client, token=None):
        self.client, self.token = client, token

    def as_(self, token):
        return Api(self.client, token)

    def raw(self, method, path, **kwargs):
        headers = {"Authorization": f"Bearer {self.token}"} if self.token else {}
        return self.client.open(f"/api/v1{path}", method=method, headers=headers, **kwargs)

    def __call__(self, method, path, json=None, **kwargs):
        response = self.raw(method, path, json=json, **kwargs)
        return response.status_code, response.get_json()

    def get(self, path):
        return self("GET", path)

    def post(self, path, json=None):
        return self("POST", path, json or {})

    def put(self, path, json):
        return self("PUT", path, json)

    def delete(self, path):
        return self("DELETE", path)

    def upload(self, business_id, type_, content=PDF, name="doc.pdf"):
        from io import BytesIO
        response = self.raw(
            "POST", f"/businesses/{business_id}/documents", data={"type": type_, "file": (BytesIO(content), name)}
        )
        return response.status_code, response.get_json()


@pytest.fixture
def api(app):
    return Api(app.test_client())


@pytest.fixture
def make_user(app, api):
    """Create a verified user with a role and return a logged-in client for them."""
    def make(role, email=None):
        email = email or f"{role}@example.com"
        with app.app_context():
            user = User(name=f"Test {role}", email=email, email_verified_at=utcnow(),
                        roles=[Role.query.filter_by(name=role).one()])
            user.set_password(PASSWORD)
            db.session.add(user)
            db.session.commit()
        status, body = api.post("/auth/login", {"email": email, "password": PASSWORD})
        assert status == 200, body
        client = api.as_(body["data"]["access_token"])
        client.id = body["data"]["user"]["id"]
        return client
    return make


def code_from(message):
    return re.search(r"\b\d{6}\b", message.body).group()


def business_data(**changes):
    return {
        "kind": "customer", "legal_name": "Acme Steel Private Limited", "business_type": "Private Limited",
        "pan": "AAPFU0939F", "gstin": "27AAPFU0939F1ZV", "contact_email": "office@acme.example.com",
        "contact_mobile": "+91 98765 43210", "address_line1": "12 Industrial Estate", "city": "Mumbai",
        "state": "Maharashtra", "pincode": "400001", **changes,
    }


@pytest.fixture
def submitted(make_user):
    """A customer with one submitted business: (client, business_id)."""
    customer = make_user("customer")
    status, body = customer.post("/businesses", business_data())
    assert status == 201, body
    business_id = body["data"]["id"]
    assert customer.upload(business_id, "pan_card")[0] == 201
    assert customer.upload(business_id, "gst_certificate")[0] == 201
    status, body = customer.post(f"/businesses/{business_id}/submit")
    assert status == 200, body
    return customer, business_id
