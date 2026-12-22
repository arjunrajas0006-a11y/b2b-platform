from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

from app.extensions import db, limiter
from app.models.base import utcnow
from app.models.user import EmailVerificationCode, User
from tests.conftest import PASSWORD, code_from

SIGNUP = {"name": "Asha Rao", "email": "Asha@Example.com", "mobile": "9876543210", "password": PASSWORD,
          "role": "customer"}
LOGIN = {"email": "asha@example.com", "password": PASSWORD}


def test_register_verify_login_logout(api, outbox):
    assert api.post("/auth/register", SIGNUP)[0] == 201
    status, body = api.post("/auth/login", LOGIN)
    assert (status, body["code"]) == (403, "email_not_verified")

    status, body = api.post("/auth/verify-email", {**LOGIN, "code": code_from(outbox[0])})
    assert status == 200
    assert body["data"]["user"]["roles"] == ["customer"]
    assert "password_hash" not in body["data"]["user"]

    me = api.as_(api.post("/auth/login", LOGIN)[1]["data"]["access_token"])
    assert me.get("/auth/me")[0] == 200
    assert me.post("/auth/logout")[0] == 200
    assert me.get("/auth/me")[0] == 401


def test_logout_clicked_several_times(app, api, outbox):
    api.post("/auth/register", SIGNUP)
    _, body = api.post("/auth/verify-email", {**LOGIN, "code": code_from(outbox[0])})
    headers = {"Authorization": f"Bearer {body['data']['access_token']}"}
    start = Barrier(6)

    def logout(_):
        start.wait()
        return app.test_client().post("/api/v1/auth/logout", headers=headers).status_code

    with ThreadPoolExecutor(6) as pool:
        codes = set(pool.map(logout, range(6)))
    assert 200 in codes and codes <= {200, 401}


def test_cannot_self_register_as_staff(api):
    for role in ("admin", "super_admin", "operations", None, ["customer"]):
        assert api.post("/auth/register", {**SIGNUP, "role": role})[0] == 400


def test_register_validation_and_bad_bodies(api):
    status, body = api.post("/auth/register", {"email": "x", "password": "short"})
    assert status == 400
    assert set(body["errors"]) == {"name", "email", "password", "mobile", "role"}
    assert api("POST", "/auth/register", ["not", "an", "object"])[0] == 400
    assert api.post("/auth/login", {"email": 5, "password": {}})[0] == 400
    assert api.post("/auth/register", {**SIGNUP, "name": "A\x00sha"})[0] == 201


def test_duplicate_verified_email_is_refused(api, make_user):
    make_user("customer", "asha@example.com")
    assert api.post("/auth/register", SIGNUP)[0] == 409


def test_someone_elses_signup_cannot_be_activated_by_the_mailbox_owner(app, api, outbox):
    """An attacker re-registers the victim's address; the victim's code must not activate that password."""
    api.post("/auth/register", SIGNUP)
    with app.app_context():
        EmailVerificationCode.query.update({"created_at": utcnow() - timedelta(minutes=5)})
        db.session.commit()
    assert api.post("/auth/register", {**SIGNUP, "password": "attacker-password"})[0] == 201
    status, _ = api.post("/auth/verify-email", {**LOGIN, "code": code_from(outbox[1])})
    assert status == 401


def test_code_attempts_and_resend_are_limited(api, outbox):
    api.post("/auth/register", SIGNUP)
    assert api.post("/auth/resend-code", LOGIN)[0] == 429
    good = code_from(outbox[0])
    bad = "000000" if good != "000000" else "111111"
    for _ in range(5):
        assert api.post("/auth/verify-email", {**LOGIN, "code": bad})[0] == 400
    assert api.post("/auth/verify-email", {**LOGIN, "code": good})[0] == 400


def test_expired_code_is_refused(app, api, outbox):
    api.post("/auth/register", SIGNUP)
    with app.app_context():
        EmailVerificationCode.query.update({"expires_at": utcnow() - timedelta(seconds=1)})
        db.session.commit()
    assert api.post("/auth/verify-email", {**LOGIN, "code": code_from(outbox[0])})[0] == 400


def test_account_locks_after_five_wrong_passwords(api, make_user):
    make_user("customer", "asha@example.com")
    for _ in range(5):
        assert api.post("/auth/login", {**LOGIN, "password": "wrong"})[0] == 401
    assert api.post("/auth/login", LOGIN)[0] == 429


def test_password_reset_is_one_use_and_signs_out_everywhere(api, make_user, outbox):
    user = make_user("customer", "asha@example.com")
    assert api.post("/auth/forgot-password", {"email": "nobody@example.com"})[0] == 200
    assert outbox == []
    api.post("/auth/forgot-password", {"email": "asha@example.com"})
    token = outbox[0].body.split("token=")[1].split()[0]
    payload = {"token": token, "new_password": "a-brand-new-password"}
    assert api.post("/auth/reset-password", payload)[0] == 200
    assert api.post("/auth/reset-password", payload)[0] == 400
    assert user.get("/auth/me")[0] == 401
    assert api.post("/auth/login", LOGIN)[0] == 401
    assert api.post("/auth/login", {**LOGIN, "password": "a-brand-new-password"})[0] == 200


def test_change_password_and_profile(api, make_user):
    user = make_user("supplier")
    assert user.put("/user/profile", {"name": "New Name", "mobile": "98765-43210"})[1]["data"]["mobile"] == "9876543210"
    assert user.put("/user/profile", {"name": "", "mobile": "x"})[0] == 400
    assert user.post("/user/change-password", {"current_password": "no", "new_password": PASSWORD})[0] == 400
    assert user.post("/user/change-password", {"current_password": PASSWORD, "new_password": "another-password"})[0] == 200
    assert user.get("/auth/me")[0] == 401


def test_bad_tokens_and_unknown_routes_return_json(api):
    assert api.get("/auth/me")[0] == 401
    assert api.as_("garbage").get("/auth/me")[0] == 401
    status, body = api.get("/nope")
    assert (status, body["success"]) == (404, False)


def test_rate_limit(api):
    limiter.enabled = True
    limiter.reset()
    results = [api.post("/auth/login", {**LOGIN, "email": "x@example.com"})[0] for _ in range(21)]
    limiter.enabled = False
    assert results[-1] == 429


def test_email_is_stored_lower_case(app, api):
    api.post("/auth/register", SIGNUP)
    with app.app_context():
        assert User.query.one().email == "asha@example.com"
