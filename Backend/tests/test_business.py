import pytest

from app.extensions import db
from app.models.business import APPROVED, NEEDS_INFORMATION, REJECTED, TRANSITIONS
from app.models.roles import DEFAULT_ROLES
from app.utils.validators import valid_gstin
from tests.conftest import PDF, business_data


def decide(client, business_id, decision, note=""):
    return client.post(f"/manage/verifications/{business_id}/decision", {"decision": decision, "note": note})


def test_full_verification_with_request_for_information(make_user, submitted, outbox):
    customer, business_id = submitted
    admin = make_user("admin")
    assert customer.put(f"/businesses/{business_id}", business_data())[0] == 409

    assert decide(admin, business_id, APPROVED)[0] == 409  # must be taken into review first
    assert admin.post(f"/manage/verifications/{business_id}/start")[0] == 200
    assert decide(admin, business_id, NEEDS_INFORMATION)[0] == 400  # a reason is required
    assert decide(admin, business_id, NEEDS_INFORMATION, "Upload a clearer PAN card")[0] == 200
    assert "clearer PAN card" in outbox[-1].body

    assert customer.put(f"/businesses/{business_id}", business_data(city="Pune"))[0] == 200
    assert customer.post(f"/businesses/{business_id}/submit")[0] == 200
    admin.post(f"/manage/verifications/{business_id}/start")
    assert decide(admin, business_id, APPROVED)[0] == 200
    assert decide(admin, business_id, REJECTED, "Too late")[0] == 409

    data = customer.get(f"/businesses/{business_id}")[1]["data"]
    assert data["status"] == APPROVED
    assert [e["to_status"] for e in data["events"]] == [
        "SUBMITTED", "UNDER_REVIEW", "NEEDS_INFORMATION", "SUBMITTED", "UNDER_REVIEW", "APPROVED"]
    assert "actor_name" not in data["events"][0]
    actions = [row["action"] for row in admin.get("/manage/audit-logs")[1]["data"]]
    assert {"business.created", "business.submitted", "business.approved", "document.uploaded"} <= set(actions)


def test_other_users_cannot_reach_a_business(make_user, submitted):
    customer, business_id = submitted
    document_id = customer.get(f"/businesses/{business_id}")[1]["data"]["documents"][0]["id"]
    for other in (make_user("customer", "other@example.com"), make_user("supplier")):
        assert other.get("/businesses")[1]["data"] == []
        assert other.get(f"/businesses/{business_id}")[0] == 404
        assert other.put(f"/businesses/{business_id}", business_data())[0] == 404
        assert other.post(f"/businesses/{business_id}/submit")[0] == 404
        assert other.upload(business_id, "other")[0] == 404
        assert other.get(f"/businesses/{business_id}/documents/{document_id}/download")[0] == 404
        assert other.delete(f"/businesses/{business_id}/documents/{document_id}")[0] == 404
        assert other.get(f"/manage/verifications/{business_id}")[0] == 403
        assert other.get(f"/manage/verifications/{business_id}/documents/{document_id}/download")[0] == 403


def test_document_of_another_business_is_not_served(make_user, submitted):
    customer, business_id = submitted
    document_id = customer.get(f"/businesses/{business_id}")[1]["data"]["documents"][0]["id"]
    other = make_user("customer", "other@example.com")
    mine = other.post("/businesses", business_data())[1]["data"]["id"]
    assert other.get(f"/businesses/{mine}/documents/{document_id}/download")[0] == 404
    assert other.delete(f"/businesses/{mine}/documents/{document_id}")[0] == 404


def test_download_is_private_and_audited_for_staff(make_user, submitted):
    customer, business_id = submitted
    document = customer.get(f"/businesses/{business_id}")[1]["data"]["documents"][0]
    assert "storage_key" not in document
    path = f"/documents/{document['id']}/download"
    response = customer.raw("GET", f"/businesses/{business_id}{path}")
    assert response.data == PDF
    assert "no-store" in response.headers["Cache-Control"]
    assert response.headers["Content-Disposition"].startswith("attachment")
    admin = make_user("admin")
    assert admin.raw("GET", f"/manage/verifications/{business_id}{path}").data == PDF
    assert admin.get("/manage/audit-logs")[1]["data"][0]["action"] == "document.viewed_by_staff"


def test_upload_rules(make_user):
    customer = make_user("customer")
    business_id = customer.post("/businesses", business_data())[1]["data"]["id"]
    assert customer.post(f"/businesses/{business_id}/submit")[0] == 400  # documents missing
    assert customer.upload(business_id, "pan_card", b"<script>alert(1)</script>", "fake.pdf")[0] == 400
    assert customer.upload(business_id, "nonsense")[0] == 400
    assert customer.upload(business_id, "pan_card", PDF + b"0" * (10 * 1024 * 1024))[0] == 400
    assert customer.upload(business_id, "pan_card", PDF + b"0" * (11 * 1024 * 1024))[0] == 413
    status, body = customer.upload(business_id, "pan_card", PDF, "../../evil.exe")
    assert (status, body["data"]["file_name"]) == (201, "evil.pdf")
    assert customer.delete(f"/businesses/{business_id}/documents/{body['data']['id']}")[0] == 200
    assert customer.get(f"/businesses/{business_id}")[1]["data"]["documents"] == []


@pytest.mark.parametrize("changes, field", [
    ({"pan": "123"}, "pan"), ({"gstin": "27AAPFU0939F1ZX"}, "gstin"), ({"pan": "ABCDE1234F"}, "gstin"),
    ({"pincode": "012345"}, "pincode"), ({"contact_mobile": "12"}, "contact_mobile"),
    ({"business_type": "Pirate"}, "business_type"), ({"legal_name": "x" * 201}, "legal_name"),
    ({"city": {"a": 1}}, "city"),
])
def test_business_validation(make_user, changes, field):
    status, body = make_user("customer").post("/businesses", business_data(**changes))
    assert status == 400
    assert list(body["errors"]) == [field]


def test_gstin_check_digit():
    assert valid_gstin("27AAPFU0939F1ZV")
    assert not valid_gstin("27AAPFU0939F1ZW")
    assert not valid_gstin("")


def test_status_cannot_be_set_through_the_profile(make_user):
    customer = make_user("customer")
    status, body = customer.post("/businesses", business_data(status="APPROVED", id=99))
    assert (status, body["data"]["status"], body["data"]["id"]) == (201, "DRAFT", 1)


def test_kind_must_match_the_account(make_user):
    customer = make_user("customer")
    assert customer.post("/businesses", business_data(kind="supplier"))[0] == 403
    assert customer.post("/businesses", business_data(kind=["customer"]))[0] == 403
    assert make_user("supplier").post("/businesses", business_data(kind="supplier"))[0] == 201


def test_reviewer_sees_gstin_clash_and_filters(make_user, submitted):
    supplier = make_user("supplier")
    supplier.post("/businesses", business_data(kind="supplier", legal_name="Copycat 100%"))
    admin = make_user("admin")
    data = admin.get(f"/manage/verifications/{submitted[1]}")[1]["data"]
    assert [b["legal_name"] for b in data["same_gstin"]] == ["Copycat 100%"]
    assert admin.get("/manage/verifications")[1]["meta"]["total"] == 1  # drafts are hidden
    assert admin.get("/manage/verifications?status=DRAFT&search=100%25")[1]["meta"]["total"] == 1
    assert admin.get("/manage/verifications?status=DRAFT&search=%25%25")[1]["meta"]["total"] == 0


def test_reviewer_cannot_approve_own_business(app, make_user, submitted):
    customer, business_id = submitted
    boss = make_user("super_admin")
    boss.put(f"/manage/users/{customer.id}", {"name": "Now Admin", "role": "admin", "is_active": True})
    assert customer.post(f"/manage/verifications/{business_id}/start")[0] == 403


def test_operations_can_view_but_not_decide(make_user, submitted):
    staff = make_user("operations")
    assert staff.get(f"/manage/verifications/{submitted[1]}")[0] == 200
    assert staff.post(f"/manage/verifications/{submitted[1]}/start")[0] == 403
    assert decide(staff, submitted[1], APPROVED)[0] == 403


def test_every_status_is_in_the_transition_table():
    assert set().union(*TRANSITIONS.values()) <= set(TRANSITIONS)


def test_models_match_migrations(app):
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext
    with app.app_context(), db.engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), db.metadata) == []


ADMIN_ROUTES = [
    ("GET", "/dashboard/summary", "dashboard.view"), ("GET", "/manage/users", "users.view"),
    ("POST", "/manage/users", "users.manage"), ("PUT", "/manage/users/1", "users.manage"),
    ("GET", "/manage/roles", "users.view"), ("PUT", "/manage/roles/1/permissions", "roles.manage"),
    ("GET", "/manage/verifications", "businesses.view_all"), ("GET", "/manage/audit-logs", "audit.view"),
    ("POST", "/manage/verifications/1/start", "verifications.review"), ("GET", "/businesses", "businesses.own"),
]


@pytest.mark.parametrize("role", DEFAULT_ROLES)
def test_permission_matrix(api, make_user, role):
    client = make_user(role)
    for method, path, permission in ADMIN_ROUTES:
        allowed = permission in DEFAULT_ROLES[role][1]
        assert (client(method, path, {})[0] != 403) == allowed, (role, method, path)
        assert api(method, path, {})[0] == 401
