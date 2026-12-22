from app.models.business import Business
from app.extensions import db
from tests.conftest import business_data
from tests.test_images import cloud, send  # noqa: F401 (fixture)
from tests.test_trade import listing_data, make_trader, market, place_order, product, quote_data, rfq_data  # noqa: F401


def test_waiting_requests_reach_a_new_supplier(make_trader, make_user, product, app):  # noqa: F811
    customer, late = make_trader("customer"), make_trader("supplier")
    pending = make_trader("supplier", "pending@example.com", "Pending", status="UNDER_REVIEW")
    pending.post("/listings", listing_data(pending, product))
    rfq = customer.post("/rfqs", rfq_data(customer, product))[1]["data"]
    assert rfq["status"] == "OPEN"
    late.post("/listings", listing_data(late, product, is_active=False))
    assert late.get("/rfqs")[1]["data"] == []
    late.post("/listings", listing_data(late, product, grade="B"))
    late.post("/listings", listing_data(late, product, grade="C"))  # invited only once
    assert [r["status"] for r in late.get("/rfqs")[1]["data"]] == ["SENT_TO_SUPPLIERS"]
    assert pending.get("/rfqs")[1]["data"] == []
    status, body = make_user("admin").post(f"/manage/verifications/{pending.business}/decision", {"decision": "APPROVED"})
    assert status == 200, body
    assert len(pending.get("/rfqs")[1]["data"]) == 1
    assert pending.get("/notifications")[1]["meta"]["unread"] == 2


def test_delete_drafts_and_unused_products(market, make_trader, make_user, cloud):  # noqa: F811
    m = market
    assert m.customer.delete(m.path)[0] == 409  # suppliers already have it
    draft = m.customer.post("/rfqs", rfq_data(m.customer, m.product, submit=False))[1]["data"]["id"]
    assert make_trader("customer", "x@example.com").delete(f"/rfqs/{draft}")[0] == 404
    assert m.customer.delete(f"/rfqs/{draft}")[0] == 200
    assert m.customer.get(f"/rfqs/{draft}")[0] == 404

    unused = m.supplier.post("/listings", listing_data(m.supplier, m.product, grade="Unused"))[1]["data"]["id"]
    send(m.supplier, f"/listings/{unused}/image")
    assert make_trader("supplier", "y@example.com").delete(f"/listings/{unused}")[0] == 404
    assert m.supplier.delete(f"/listings/{unused}")[0] == 200
    assert cloud.deleted == ["tests/listings/1"]
    place_order(m)
    assert m.supplier.delete(f"/listings/{m.listing}")[0] == 409
    admin = make_user("admin")
    assert admin.delete(f"/catalogue/manage/products/{m.product}")[0] == 409
    new = {"category": "metals", "group_name": "Zinc", "name": "Dust", "unit": "KG"}
    new = admin.post("/catalogue/manage/products", new)[1]["data"]["id"]
    assert m.supplier.delete(f"/catalogue/manage/products/{new}")[0] == 403
    assert admin.delete(f"/catalogue/manage/products/{new}")[0] == 200


def test_delete_a_draft_business(app, make_user, make_trader, product):  # noqa: F811
    customer = make_user("customer")
    mine = customer.post("/businesses", business_data())[1]["data"]["id"]
    customer.upload(mine, "pan_card")
    assert customer.delete(f"/businesses/{mine}")[0] == 200
    with app.app_context():
        assert db.session.scalar(db.text("SELECT count(*) FROM stored_files")) == 0
        assert not Business.query.count()
    approved = make_trader("supplier")
    assert approved.delete(f"/businesses/{approved.business}")[0] == 409
    draft = make_trader("supplier", "d@example.com", status="DRAFT")
    listing = draft.post("/listings", listing_data(draft, product))[1]["data"]["id"]
    assert draft.delete(f"/businesses/{draft.business}")[0] == 409
    draft.delete(f"/listings/{listing}")
    assert draft.delete(f"/businesses/{draft.business}")[0] == 200


def test_portal_figures_and_search(market, make_trader):  # noqa: F811
    m = market
    assert m.supplier.get("/dashboard/supplier")[1]["data"]["enquiries_new"] == 1
    assert m.customer.get("/dashboard/customer")[1]["data"]["rfqs_waiting"] == 1
    assert m.customer.get("/dashboard/supplier")[0] == 403
    place_order(m)
    supplier = m.supplier.get("/dashboard/supplier")[1]["data"]
    assert (supplier["enquiries_new"], supplier["orders_sent"], supplier["listings"]) == (0, 1, 1)
    customer = m.customer.get("/dashboard/customer")[1]["data"]
    assert customer["orders_active"] == 1 and float(customer["order_value"]) > 0
    for client in (m.customer, m.supplier):
        for path, found in (("/rfqs", ("RFQ-00001", "1", "tmt", "pune")), ("/orders", ("PO-00001", "tmt", "company"))):
            for term in found:
                assert len(client.get(f"{path}?search={term}")[1]["data"]) == 1, (path, term)
            assert client.get(f"{path}?search=%25")[1]["data"] == []
    stranger = make_trader("customer", "s@example.com")
    assert stranger.get("/orders?search=tmt")[1]["data"] == []
    assert stranger.get("/dashboard/customer")[1]["data"]["orders"] == 0


def test_profile_photo(make_user, cloud):  # noqa: F811
    user = make_user("customer")
    status, body = send(user, "/user/profile/photo")
    assert status == 200 and body["data"]["image_url"]
    assert cloud.uploads[0]["folder"] == "tests/profiles" and cloud.uploads[0]["transformation"]["width"] == 400
    assert user.get("/auth/me")[1]["data"]["image_url"] == body["data"]["image_url"]
    assert send(user, "/user/profile/photo", b"%PDF-1.4")[0] == 400
    assert user.delete("/user/profile/photo")[1]["data"]["image_url"] is None
    assert cloud.deleted == ["tests/profiles/1"]
