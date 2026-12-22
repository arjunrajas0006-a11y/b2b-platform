from tests.conftest import PASSWORD

NEW = {"name": "Ops Person", "email": "ops@example.com", "password": PASSWORD, "role": "operations"}


def test_admin_manages_users_but_not_admins(api, make_user):
    admin, boss = make_user("admin"), make_user("super_admin")
    status, body = admin.post("/manage/users", NEW)
    assert status == 201
    assert api.post("/auth/login", {"email": NEW["email"], "password": PASSWORD})[0] == 200
    assert admin.post("/manage/users", NEW)[0] == 409

    for role in ("admin", "super_admin"):
        assert admin.post("/manage/users", {**NEW, "email": f"{role}2@example.com", "role": role})[0] == 403
    promote = {"name": "Ops Person", "role": "admin", "is_active": True}
    assert admin.put(f"/manage/users/{body['data']['id']}", promote)[0] == 403
    assert admin.put(f"/manage/users/{boss.id}", {**promote, "role": "customer"})[0] == 403
    assert boss.put(f"/manage/users/{body['data']['id']}", promote)[0] == 200


def test_deactivation_ends_the_session(api, make_user):
    admin, customer = make_user("admin"), make_user("customer")
    change = {"name": "Test customer", "role": "customer", "is_active": False}
    assert admin.put(f"/manage/users/{customer.id}", change)[0] == 200
    assert customer.get("/auth/me")[0] == 401
    assert api.post("/auth/login", {"email": "customer@example.com", "password": PASSWORD})[0] == 403


def test_nobody_can_lock_themselves_out(make_user):
    boss = make_user("super_admin")
    base = {"name": "Boss", "role": "super_admin", "is_active": True}
    assert boss.put(f"/manage/users/{boss.id}", base)[0] == 200
    assert boss.put(f"/manage/users/{boss.id}", {**base, "is_active": False})[0] == 409
    assert boss.put(f"/manage/users/{boss.id}", {**base, "role": "admin"})[0] == 409


def test_role_permissions_take_effect_immediately(make_user):
    boss, staff = make_user("super_admin"), make_user("operations")
    roles = {r["name"]: r for r in boss.get("/manage/roles")[1]["data"]["roles"]}
    path = f"/manage/roles/{roles['operations']['id']}/permissions"
    assert staff.get("/manage/audit-logs")[0] == 403
    assert boss.put(path, {"permissions": ["dashboard.view", "audit.view", "audit.view"]})[0] == 200
    assert staff.get("/manage/audit-logs")[0] == 200
    assert staff.get("/manage/verifications")[0] == 403
    assert boss.put(path, {"permissions": ["everything"]})[0] == 400
    assert boss.put(f"/manage/roles/{roles['super_admin']['id']}/permissions", {"permissions": []})[0] == 409


def test_dashboard_and_paging(make_user, submitted):
    admin = make_user("admin")
    data = admin.get("/dashboard/summary")[1]["data"]
    assert data == {"total_customers": 1, "total_suppliers": 0, "pending_verifications": 1,
                    "approved_businesses": 0, "active_users": 2}
    body = admin.get("/manage/users?per_page=1&page=2")[1]
    assert (len(body["data"]), body["meta"]["pages"]) == (1, 2)
    assert admin.get("/manage/users?page=abc&per_page=-4")[0] == 200
    assert admin.get("/manage/users?search=admin")[1]["meta"]["total"] == 1
