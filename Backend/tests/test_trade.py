from datetime import timedelta

import pytest

from app.extensions import db
from app.models.business import APPROVED, Business, BusinessMember
from app.models.catalogue import Listing, Product
from app.models.order import Order
from app.models.rfq import Quotation, Rfq
from app.utils.fields import today
from tests.conftest import business_data


def day(days):
    return (today() + timedelta(days=days)).isoformat()


@pytest.fixture
def product(app):
    with app.app_context():
        item = Product(category="metals", group_name="Long steel", name="TMT bars", unit="MT")
        db.session.add(item)
        db.session.commit()
        return item.id


@pytest.fixture
def make_trader(app, make_user):
    """A logged-in user with one verified business."""
    def make(kind, email=None, name=None, status=APPROVED):
        client = make_user(kind, email)
        values = business_data(kind=kind, legal_name=name or f"{kind} company")
        with app.app_context():
            business = Business(status=status, **values)
            business.members.append(BusinessMember(user_id=client.id, is_owner=True))
            db.session.add(business)
            db.session.commit()
            client.business = business.id
        return client
    return make


def listing_data(client, product, **changes):
    return {"business_id": client.business, "product_id": product, "grade": "Fe 550D", "price": "52000",
            "min_quantity": "1", "stock": "100", "location": "Mumbai", **changes}


def rfq_data(client, product, **changes):
    return {"business_id": client.business, "delivery_address": "Plot 7, MIDC", "delivery_city": "Pune",
            "delivery_state": "Maharashtra", "delivery_pincode": "411001", "closes_on": day(5), "required_by": day(20),
            "payment_terms": "net_30", "items": [{"product_id": product, "grade": "Fe 550D", "quantity": "10.5"}],
            "submit": True, **changes}


def quote_data(rfq, listing=None, price="50000", **changes):
    return {"freight": "1500", "delivery_days": 7, "valid_until": day(10), "payment_terms": "net_30",
            "items": [{"rfq_item_id": item["id"], "price": price, "gst_rate": "18", "listing_id": listing}
                      for item in rfq["items"]], **changes}


@pytest.fixture
def market(make_trader, product):
    """A customer, a supplier with stock, and a request the supplier received."""
    class Market:
        pass
    m = Market()
    m.product = product
    m.customer, m.supplier = make_trader("customer"), make_trader("supplier")
    status, body = m.supplier.post("/listings", listing_data(m.supplier, product))
    assert status == 201, body
    m.listing = body["data"]["id"]
    status, body = m.customer.post("/rfqs", rfq_data(m.customer, product))
    assert status == 201, body
    m.rfq = body["data"]
    m.path = f"/rfqs/{m.rfq['id']}"
    return m


def place_order(m, **quote):
    status, body = m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq, m.listing, **quote))
    assert status == 200, body
    offer = m.customer.get(m.path)[1]["data"]["quotations"][0]
    status, body = m.customer.post(f"{m.path}/quotations/{offer['id']}/accept", {"revision": offer["revision"]})
    assert status == 201, body
    return f"/orders/{body['data']['order_id']}"


def stock(app, listing):
    with app.app_context():
        return db.session.get(Listing, listing).stock


def test_request_to_closed_order(app, market, make_user, outbox):
    m, admin = market, make_user("admin")
    assert m.rfq["status"] == "SENT_TO_SUPPLIERS"
    assert m.supplier.get("/rfqs")[1]["data"][0]["number"] == m.rfq["number"]

    # Quote, negotiate, revise, accept
    m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq, m.listing))
    offer = m.customer.get(m.path)[1]["data"]["quotations"][0]
    assert (offer["subtotal"], offer["tax"], offer["total"]) == ("525000.00", "94500.00", "621000.00")
    quote_path = f"{m.path}/quotations/{offer['id']}"
    assert m.customer.post(f"{quote_path}/messages", {"body": "Can you do 49000?"})[0] == 200
    assert m.supplier.get(m.path)[1]["data"]["quotation"]["status"] == "UNDER_NEGOTIATION"
    assert m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq, m.listing, price="49000"))[0] == 200
    assert m.customer.post(f"{quote_path}/accept", {"revision": 1})[0] == 409  # looked at the old offer
    status, body = m.customer.post(f"{quote_path}/accept", {"revision": 2})
    assert status == 201
    assert m.customer.post(f"{quote_path}/accept", {"revision": 2})[0] == 409  # no second order
    order = f"/orders/{body['data']['order_id']}"
    assert "purchase order" in outbox[-1].body

    # Confirm, prepare, dispatch, track, deliver
    assert m.supplier.post(f"{order}/dispatch", {"carrier": "VRL"})[0] == 409  # steps cannot be skipped
    assert m.supplier.post(f"{order}/confirm")[0] == 200
    assert str(stock(app, m.listing)) == "89.500"
    assert m.supplier.post(f"{order}/start")[0] == 200
    assert m.supplier.post(f"{order}/dispatch", {})[0] == 400
    assert m.supplier.post(f"{order}/dispatch", {"carrier": "VRL", "vehicle_number": "MH12AB1234"})[0] == 200
    assert m.supplier.post(f"{order}/track", {"status": "DELIVERED", "note": "x"})[0] == 400
    assert m.supplier.post(f"{order}/track", {"status": "IN_TRANSIT", "note": "Lonavala"})[0] == 200
    assert m.supplier.post(f"{order}/deliver", {"received_by": "Me"})[0] == 409  # not the supplier's to confirm
    assert m.customer.post(f"{order}/deliver", {"received_by": "Asha"})[0] == 200

    # Invoice and payment
    assert m.supplier.post(f"{order}/invoice", {"number": "INV-1", "issued_on": day(0)})[0] == 200
    data = m.customer.get(order)[1]["data"]
    assert (data["total"], data["invoice"]["due_on"]) == ("608610.00", day(30))
    pay = {"amount": "608610.01", "method": "bank_transfer", "reference": "UTR1", "paid_on": day(0)}
    assert m.customer.post(f"{order}/payments", pay)[0] == 400
    assert m.customer.post(f"{order}/payments", {**pay, "amount": "600000"})[0] == 200
    assert m.customer.post(f"{order}/payments", {**pay, "amount": "8610"})[0] == 400  # same reference
    assert m.customer.post(f"{order}/payments", {**pay, "amount": "8610", "reference": "UTR2"})[0] == 200
    assert m.customer.get(order)[1]["data"]["paid"] == "0"  # reported is not paid
    for client in (m.customer, m.supplier):
        assert client.post("/payments/1/decision", {"status": "SUCCEEDED"})[0] == 403
    assert admin.post("/payments/1/decision", {"status": "SUCCEEDED"})[0] == 200
    assert admin.post("/payments/1/decision", {"status": "FAILED", "note": "x"})[0] == 409
    assert m.customer.get(order)[1]["data"]["status"] == "DELIVERED"
    assert admin.post("/payments/2/decision", {"status": "SUCCEEDED"})[0] == 200
    data = m.customer.get(order)[1]["data"]
    assert (data["status"], data["paid"]) == ("CLOSED", "608610.00")
    assert [e["to_status"] for e in data["history"]] == [
        "SENT", "SUPPLIER_CONFIRMED", "IN_FULFILMENT", "DISPATCHED", "DELIVERED", "CLOSED"]

    figures = admin.get("/dashboard/trade")[1]["data"]
    assert (figures["conversion"], figures["on_time"], figures["order_value"]) == (100, 100, "608610.00")
    actions = {row["action"] for row in admin.get("/manage/audit-logs?per_page=100")[1]["data"]}
    assert {"rfq.submitted", "quotation.revised", "order.created", "order.delivered", "payment.succeeded"} <= actions


def test_outsiders_and_competitors_see_nothing(market, make_trader, make_user):
    m = market
    rival = make_trader("supplier", "rival@example.com", "Rival")
    stranger = make_trader("customer", "stranger@example.com")
    for client in (rival, stranger):
        assert client.get(m.path)[0] == 404
        assert client.get("/rfqs")[1]["data"] == []
    order = place_order(m)
    for client in (rival, stranger):
        assert client.get(order)[0] == 404
        assert client.post(f"{order}/confirm")[0] == 404
        assert client.get("/orders")[1]["data"] == []
        assert client.put(f"/listings/{m.listing}", listing_data(client, m.product))[0] in (403, 404)
    assert rival.get("/payments")[0] == 403
    assert rival.get("/dashboard/trade")[0] == 403


def test_suppliers_do_not_see_the_customer_or_other_offers(make_trader, product):
    customer = make_trader("customer", name="Secret Buyer")
    first, second = make_trader("supplier", name="First"), make_trader("supplier", "two@example.com", "Second")
    for supplier in (first, second):
        supplier.post("/listings", listing_data(supplier, product))
    rfq = customer.post("/rfqs", rfq_data(customer, product))[1]["data"]
    path = f"/rfqs/{rfq['id']}"
    assert first.put(f"{path}/quotation", quote_data(rfq, price="41234"))[0] == 200
    response = second.raw("GET", path).get_data(as_text=True)
    assert "Secret Buyer" not in response and "41234" not in response and "MIDC" not in response
    offer = customer.get(path)[1]["data"]["quotations"][0]["id"]
    assert second.post(f"{path}/quotations/{offer}/messages", {"body": "hi"})[0] == 404

    assert second.put(f"{path}/quotation", quote_data(rfq))[0] == 200
    assert customer.post(f"{path}/quotations/{offer}/accept", {"revision": 1})[0] == 201
    data = second.get(path)[1]["data"]
    assert data["quotation"]["status"] == "REJECTED" and "order" not in data
    assert "order" in first.get(path)[1]["data"]


def test_unverified_businesses_can_only_prepare(api, make_trader, product):
    customer = make_trader("customer", status="DRAFT")
    supplier = make_trader("supplier", status="SUBMITTED")
    assert customer.post("/rfqs", rfq_data(customer, product))[0] == 403
    status, body = customer.post("/rfqs", rfq_data(customer, product, submit=False))  # preparing is fine
    assert status == 201 and not body["data"]["is_verified"]
    assert customer.post(f"/rfqs/{body['data']['id']}/submit")[0] == 403
    assert supplier.post("/listings", listing_data(supplier, product))[0] == 201
    assert api.get("/catalogue/products")[1]["data"][0]["supplier_count"] == 0  # not public before verification
    buyer = make_trader("customer", "buyer@example.com")
    assert buyer.post("/rfqs", rfq_data(buyer, product))[1]["data"]["status"] == "OPEN"
    assert supplier.get("/rfqs")[1]["data"] == []
    refused = make_trader("supplier", "refused@example.com", status="REJECTED")
    assert refused.post("/listings", listing_data(refused, product))[0] == 403


def test_staff_invite_a_supplier_when_none_matches(make_trader, make_user, product):
    customer, supplier, staff = make_trader("customer"), make_trader("supplier"), make_user("operations")
    rfq = customer.post("/rfqs", rfq_data(customer, product))[1]["data"]
    path = f"/rfqs/{rfq['id']}"
    assert rfq["status"] == "OPEN"
    assert staff.get("/notifications")[1]["meta"]["unread"] == 1
    assert supplier.get(path)[0] == 404
    choice = staff.get(f"{path}/suppliers")[1]["data"][0]["id"]
    assert customer.post(f"{path}/invites", {"business_id": choice})[0] == 403
    assert staff.post(f"{path}/invites", {"business_id": choice})[0] == 200
    assert staff.post(f"{path}/invites", {"business_id": choice})[0] == 409
    assert supplier.get(path)[1]["data"]["status"] == "SENT_TO_SUPPLIERS"
    assert supplier.put(f"{path}/quotation", quote_data(rfq))[0] == 200


def test_drafts_are_private_and_editable(market, make_user):
    m = market
    draft = m.customer.post("/rfqs", rfq_data(m.customer, m.product, submit=False))[1]["data"]
    path = f"/rfqs/{draft['id']}"
    assert draft["status"] == "DRAFT"
    assert make_user("admin").get(path)[0] == 404
    assert m.supplier.get(path)[0] == 404
    change = rfq_data(m.customer, m.product, delivery_city="Nashik", submit=False)
    assert m.customer.put(path, change)[1]["data"]["delivery_city"] == "Nashik"
    assert m.customer.post(f"{path}/submit")[0] == 200
    assert m.customer.put(path, change)[0] == 409


def test_dates_close_requests_and_offers(app, market):
    m = market
    m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq))
    with app.app_context():
        Quotation.query.update({"valid_until": today() - timedelta(days=1)})
        db.session.commit()
    offer = m.customer.get(m.path)[1]["data"]["quotations"][0]
    assert offer["status"] == "EXPIRED"
    assert m.customer.post(f"{m.path}/quotations/{offer['id']}/accept", {"revision": 1})[0] == 409
    assert m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq))[0] == 200  # renewed
    with app.app_context():
        Quotation.query.update({"valid_until": today() - timedelta(days=1)})
        Rfq.query.update({"closes_on": today() - timedelta(days=1)})
        db.session.commit()
    assert m.customer.get("/rfqs")[1]["data"][0]["status"] == "EXPIRED"
    assert m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq))[0] == 409


def test_withdraw_decline_and_cancel(market):
    m = market
    assert m.supplier.post(f"{m.path}/decline")[0] == 200
    assert m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq))[0] == 200
    assert m.supplier.post(f"{m.path}/decline")[0] == 409
    assert m.supplier.post(f"{m.path}/withdraw")[0] == 200
    assert m.customer.get(m.path)[1]["data"]["quotations"] == []
    assert m.supplier.put(f"{m.path}/quotation", quote_data(m.rfq))[0] == 200
    assert m.customer.post(f"{m.path}/cancel")[0] == 200
    assert m.supplier.get(m.path)[1]["data"]["quotation"]["status"] == "REJECTED"


def test_stock_is_never_negative_and_returns_on_cancellation(app, market, make_user):
    m, staff = market, make_user("operations")
    order = place_order(m)
    m.supplier.put(f"/listings/{m.listing}", listing_data(m.supplier, m.product, stock="5"))
    status, body = m.supplier.post(f"{order}/confirm")
    assert status == 409 and "5 MT" in body["message"]
    m.supplier.put(f"/listings/{m.listing}", listing_data(m.supplier, m.product, stock="20"))
    assert m.supplier.post(f"{order}/confirm")[0] == 200
    assert m.customer.post(f"{order}/cancel", {"note": "Changed plans"})[0] == 409  # too late for the customer
    assert staff.post(f"{order}/cancel", {})[0] == 400
    assert staff.post(f"{order}/cancel", {"note": "Agreed by both"})[0] == 200
    assert str(stock(app, m.listing)) == "20.000"
    reasons = [row["reason"] for row in m.supplier.get(f"/listings/{m.listing}/movements")[1]["data"]]
    assert reasons[0].startswith("Returned") and reasons[1].startswith("Reserved")


def test_order_documents_are_private(market, make_trader):
    m = market
    order = place_order(m)
    from io import BytesIO
    from tests.conftest import PDF
    def send(kind, content=PDF):
        return m.supplier.raw("POST", f"{order}/documents", data={"type": kind, "file": (BytesIO(content), "a.pdf")})
    assert send("invoice").status_code == 200
    assert send("virus").status_code == 400
    assert send("invoice", b"<script>").status_code == 400
    document = m.customer.get(order)[1]["data"]["documents"][0]
    assert "storage_key" not in document
    path = f"{order}/documents/{document['id']}/download"
    assert m.customer.raw("GET", path).data == PDF
    assert make_trader("customer", "other@example.com").get(path)[0] == 404


@pytest.mark.parametrize("changes, field", [
    ({"items": []}, "items"), ({"items": "x"}, "items"), ({"closes_on": "soon"}, "closes_on"),
    ({"required_by": day(1)}, "required_by"), ({"payment_terms": ["net_30"]}, "payment_terms"),
    ({"delivery_pincode": "012"}, "delivery_pincode"), ({"closes_on": day(-1)}, "closes_on"),
    ({"items": [{"product_id": 1, "quantity": "-1"}]}, "items.0.quantity"),
    ({"items": [{"product_id": 1, "quantity": "NaN"}]}, "items.0.quantity"),
    ({"items": [{"product_id": "99999999999999", "quantity": "1"}]}, "items.0.product_id"),
])
def test_request_validation(make_trader, product, changes, field):
    customer = make_trader("customer")
    status, body = customer.post("/rfqs", rfq_data(customer, product, **changes))
    assert status == 400 and list(body["errors"]) == [field]


@pytest.mark.parametrize("item, field", [
    ({"price": "0"}, "price"), ({"price": "1.234"}, "price"), ({"gst_rate": "17"}, "gst_rate"),
    ({"listing_id": 999}, "listing_id"), ({"rfq_item_id": {}}, "price"),
])
def test_quotation_validation(market, item, field):
    m = market
    data = quote_data(m.rfq)
    data["items"][0].update(item)
    status, body = m.supplier.put(f"{m.path}/quotation", data)
    assert status == 400 and f"items.{m.rfq['items'][0]['id']}.{field}" in body["errors"]


def test_catalogue(api, market, make_user):
    m, admin = market, make_user("admin")
    row = api.get("/catalogue/products?category=metals")[1]["data"][0]  # public
    assert (row["from_price"], row["supplier_count"]) == ("52000.00", 1)
    assert "business" not in row
    new = {"category": "metals", "group_name": "Zinc", "name": "Dust", "unit": "KG"}
    assert m.supplier.post("/catalogue/manage/products", new)[0] == 403
    assert admin.post("/catalogue/manage/products", new)[0] == 201
    assert admin.post("/catalogue/manage/products", new)[0] == 409
    change = {"category": "metals", "group_name": "Long steel", "name": "TMT bars", "unit": "KG"}
    assert admin.put(f"/catalogue/manage/products/{m.product}", change)[0] == 409  # already priced per MT
    assert admin.put(f"/catalogue/manage/products/{m.product}", {**change, "unit": "MT", "is_active": False})[0] == 200
    assert m.supplier.post("/listings", listing_data(m.supplier, m.product, grade="B"))[0] == 400


def test_two_customers_cannot_oversell_through_one_listing(app, market, make_trader):
    m = market
    m.supplier.put(f"/listings/{m.listing}", listing_data(m.supplier, m.product, stock="15"))
    first = place_order(m)
    m.customer = make_trader("customer", "second@example.com")
    m.rfq = m.customer.post("/rfqs", rfq_data(m.customer, m.product))[1]["data"]
    m.path = f"/rfqs/{m.rfq['id']}"
    second = place_order(m)
    assert m.supplier.post(f"{first}/confirm")[0] == 200
    assert m.supplier.post(f"{second}/confirm")[0] == 409
    with app.app_context():
        assert Order.query.count() == 2


def test_notifications(market):
    m = market
    body = m.supplier.get("/notifications")[1]
    assert body["meta"]["unread"] == 1 and m.rfq["number"] in body["data"][0]["text"]
    assert m.customer.get("/notifications")[1]["data"] == []
    m.supplier.post("/notifications/read")
    assert m.supplier.get("/notifications")[1]["meta"]["unread"] == 0
