"""Purchase orders: confirmation, dispatch, tracking, delivery, invoice and reported payments."""
from datetime import timedelta

from flask import Blueprint, abort, g, request
from sqlalchemy import or_

from app.extensions import db
from app.models.business import Business
from app.models.catalogue import Listing
from app.models.order import (
    CANCELLED, DELIVERED, DISPATCHED, IN_FULFILMENT, ORDER_DOCUMENTS, PAYMENT_METHODS, SENT, SUPPLIER_CONFIRMED,
    TRACKING_STATUSES, Invoice, Order, OrderDocument, OrderItem, Payment, Shipment,
)
from app.models.rfq import PAYMENT_TERMS
from app.utils import audit
from app.utils.decorators import login_required
from app.utils.errors import RuleError, invalid
from app.utils.fields import read_choice, read_date, read_number, read_text, today
from app.utils.notify import commit, notify_business, notify_staff
from app.utils.pagination import paginate_query, search_term
from app.utils.responses import success
from app.utils.trade import can, my_ids
from app.utils.uploads import save_document, send_document
from app.utils.validators import json_body

bp = Blueprint("orders", __name__)

MAX_DOCUMENTS = 20


def _load(order_id, lock=False):
    query = Order.query.filter_by(id=order_id)
    order = (query.with_for_update(of=Order) if lock else query).first_or_404()
    if order.customer_id in my_ids("customer"):
        return order, "customer"
    if order.supplier_id in my_ids("supplier"):
        return order, "supplier"
    if can("trade.view_all"):
        return order, "staff"
    abort(404)


def _actions(order, side):
    """What this side may do now. The endpoints enforce it and the frontend shows exactly these."""
    status, found = order.status, []
    if side == "supplier":
        found = {SENT: ["confirm", "reject"], SUPPLIER_CONFIRMED: ["start"], IN_FULFILMENT: ["dispatch"],
                 DISPATCHED: ["track"]}.get(status, [])
        if status in (DISPATCHED, DELIVERED) and not order.invoice:
            found = [*found, "invoice"]
    elif side == "customer":
        found = {SENT: ["cancel"], DISPATCHED: ["deliver"]}.get(status, [])
        if status in (SUPPLIER_CONFIRMED, IN_FULFILMENT, DISPATCHED, DELIVERED) and order.unclaimed > 0:
            found = [*found, "pay"]
    elif can("trade.manage"):
        found = {DISPATCHED: ["deliver"]}.get(status, [])
        if status in (SENT, SUPPLIER_CONFIRMED, IN_FULFILMENT):
            found = ["cancel"]
    if side != "staff" and status != CANCELLED:
        found = [*found, "upload"]
    return found


def _begin(order_id, action):
    order, side = _load(order_id, lock=True)
    if action not in _actions(order, side):
        raise RuleError("This is not possible for the order right now. Refresh the page to see its current state.")
    return order, side


def _detail(order, side):
    return {
        **order.to_dict(), "side": side, "actions": _actions(order, side), "history": order.history(),
        "items": [item.to_dict() for item in order.items], "paid": str(order.paid), "unclaimed": str(order.unclaimed),
        "shipment": order.shipment.to_dict() if order.shipment else None,
        "invoice": order.invoice.to_dict() if order.invoice else None,
        "payments": [payment.to_dict() for payment in order.payments],
        "documents": [document.to_dict() for document in order.documents],
        # Both sides may contact each other once there is an order.
        "contacts": {name: {
            "name": b.legal_name, "gstin": b.gstin, "email": b.contact_email, "mobile": b.contact_mobile,
        } for name, b in (("customer", order.customer), ("supplier", order.supplier))},
    }


def _finish(order, side, message, action, tell=(), **details):
    """Record, notify the given sides with `message` and save."""
    audit.record(f"order.{action}", "order", order.id, **details)
    for name in tell:
        notify_business(getattr(order, name), f"{order.number}: {message}", f"/orders/{order.id}")
    commit()
    return success(_detail(order, side), message)


@bp.get("")
@login_required
def list_orders():
    if can("trade.buy"):
        scope, party = Order.customer_id.in_(my_ids("customer")), "supplier"
    elif can("trade.sell"):
        scope, party = Order.supplier_id.in_(my_ids("supplier")), "customer"
    elif can("trade.view_all"):
        scope, party = db.true(), "customer"
    else:
        raise RuleError("You do not have permission to access this resource", 403)
    query = Order.query.filter(scope)
    if status := request.args.get("status"):
        query = query.filter(Order.status == status)
    if term := search_term():
        digits = term.upper().removeprefix("PO-").lstrip("0")
        query = query.filter(or_(
            Order.id == (int(digits) if digits.isascii() and digits.isdigit() and len(digits) < 10 else 0),
            Order.items.any(OrderItem.description.ilike(f"%{term}%", escape="\\")),
            getattr(Order, party).has(Business.legal_name.ilike(f"%{term}%", escape="\\")),
        ))
    items, meta = paginate_query(query.order_by(Order.id.desc()))
    return success([{**item.to_dict(), "party": getattr(item, party).legal_name} for item in items], meta=meta)


@bp.get("/<int:order_id>")
@login_required
def get_order(order_id):
    return success(_detail(*_load(order_id)))


@bp.post("/<int:order_id>/confirm")
@login_required
def confirm(order_id):
    """The supplier commits to the order, which takes the goods out of its listed stock."""
    order, side = _begin(order_id, "confirm")
    for item, listing in _locked_listings(order):
        if listing.stock < item.quantity:
            raise RuleError(
                f"Only {listing.stock.normalize():f} {item.unit} of {item.description} is in stock. "
                "Update the stock in your listings first."
            )
        listing.move_stock(-item.quantity, f"Reserved for {order.number}", g.current_user)
    order.change_status(SUPPLIER_CONFIRMED, g.current_user)
    return _finish(order, side, "The supplier confirmed the order", "confirmed", ["customer"])


def _locked_listings(order):
    ids = [item.listing_id for item in order.items if item.listing_id]
    rows = Listing.query.filter(Listing.id.in_(ids)).order_by(Listing.id).with_for_update(of=Listing)
    listings = {listing.id: listing for listing in rows}
    return [(item, listings[item.listing_id]) for item in order.items if item.listing_id]


@bp.post("/<int:order_id>/reject")
@login_required
def reject(order_id):
    return _stop(order_id, "reject")


@bp.post("/<int:order_id>/cancel")
@login_required
def cancel(order_id):
    return _stop(order_id, "cancel")


def _stop(order_id, action):
    order, side = _begin(order_id, action)
    errors = {}
    note = read_text(json_body(), "note", errors, "Reason", 1000)
    invalid(errors)
    if order.status != SENT:  # the stock was already reserved
        for item, listing in _locked_listings(order):
            listing.move_stock(item.quantity, f"Returned, {order.number} cancelled", g.current_user)
    order.change_status(CANCELLED, g.current_user, note)
    if order.unclaimed < order.total:
        notify_staff("payments.confirm", f"{order.number} was cancelled and has payments to settle", f"/orders/{order.id}")
    others = [name for name in ("customer", "supplier") if name != side]
    return _finish(order, side, f"The order was cancelled. Reason: {note[:200]}", "cancelled", others)


@bp.post("/<int:order_id>/start")
@login_required
def start(order_id):
    order, side = _begin(order_id, "start")
    order.change_status(IN_FULFILMENT, g.current_user)
    return _finish(order, side, "The supplier is preparing the goods", "started", ["customer"])


@bp.post("/<int:order_id>/dispatch")
@login_required
def dispatch(order_id):
    order, side = _begin(order_id, "dispatch")
    data, errors = json_body(), {}
    shipment = Shipment(
        status=DISPATCHED,
        carrier=read_text(data, "carrier", errors, "Transporter", 120),
        vehicle_number=read_text(data, "vehicle_number", errors, "Vehicle number", 20, required=False) or None,
        tracking_number=read_text(data, "tracking_number", errors, "Tracking number", 60, required=False) or None,
    )
    invalid(errors)
    order.shipment = shipment
    shipment.record_start(g.current_user)
    order.change_status(DISPATCHED, g.current_user)
    return _finish(order, side, "The goods were dispatched", "dispatched", ["customer"])


@bp.post("/<int:order_id>/track")
@login_required
def track(order_id):
    order, side = _begin(order_id, "track")
    data, errors = json_body(), {}
    status = read_choice(data, "status", errors, TRACKING_STATUSES, "a status")
    note = read_text(data, "note", errors, "Location or note", 300)
    invalid(errors)
    order.shipment.change_status(status, g.current_user, note)
    return _finish(order, side, f"Shipment update: {status.replace('_', ' ').lower()}. {note[:150]}", "tracked", ["customer"])


@bp.post("/<int:order_id>/deliver")
@login_required
def deliver(order_id):
    """The customer confirms receipt. Staff can do it when the customer does not."""
    order, side = _begin(order_id, "deliver")
    data, errors = json_body(), {}
    order.received_by = read_text(data, "received_by", errors, "Received by", 150)
    note = read_text(data, "note", errors, "Note", 1000, required=False) or None
    invalid(errors)
    order.delivered_on = today()
    order.shipment.change_status(DELIVERED, g.current_user, note)
    order.change_status(DELIVERED, g.current_user, note)
    order.close_if_settled(g.current_user)
    return _finish(order, side, "The delivery was confirmed", "delivered", [n for n in ("customer", "supplier") if n != side])


@bp.post("/<int:order_id>/invoice")
@login_required
def add_invoice(order_id):
    order, side = _begin(order_id, "invoice")
    data, errors = json_body(), {}
    number = read_text(data, "number", errors, "Invoice number", 40)
    issued_on = read_date(data, "issued_on", errors, "Invoice date", order.created_at.date(), today())
    invalid(errors)
    taken = Invoice.query.join(Order).filter(Order.supplier_id == order.supplier_id, Invoice.number == number)
    invalid({"number": "You already used this invoice number"} if taken.first() else {})
    due_on = issued_on + timedelta(days=PAYMENT_TERMS[order.payment_terms][1])
    order.invoice = Invoice(number=number, issued_on=issued_on, due_on=due_on)
    order.close_if_settled(g.current_user)
    return _finish(order, side, f"Invoice {number} was added", "invoiced", ["customer"], number=number)


@bp.post("/<int:order_id>/payments")
@login_required
def report_payment(order_id):
    """The customer reports a transfer. It counts only after staff confirm it."""
    order, side = _begin(order_id, "pay")
    data, errors = json_body(), {}
    amount = read_number(data, "amount", errors, "Amount", above=True)
    method = read_choice(data, "method", errors, PAYMENT_METHODS, "a payment method")
    reference = read_text(data, "reference", errors, "Reference number", 60)
    paid_on = read_date(data, "paid_on", errors, "Payment date", order.created_at.date(), today())
    if amount and amount > order.unclaimed:
        errors["amount"] = f"At most ₹{order.unclaimed} is still to be paid"
    invalid(errors)
    if any(p.reference.lower() == reference.lower() and p.status != "FAILED" for p in order.payments):
        invalid({"reference": "This payment was already reported"})
    payment = Payment(order=order, amount=amount, method=method, reference=reference, paid_on=paid_on, status="PENDING")
    db.session.add(payment)
    payment.record_start(g.current_user)
    notify_staff("payments.confirm", f"{order.number}: payment of ₹{amount} to confirm", "/manage/payments")
    return _finish(order, side, "Payment reported. We will confirm it shortly.", "payment_reported", amount=str(amount))


@bp.post("/<int:order_id>/documents")
@login_required
def upload(order_id):
    order, side = _begin(order_id, "upload")
    if len(order.documents) >= MAX_DOCUMENTS:
        raise RuleError(f"You can upload up to {MAX_DOCUMENTS} documents")
    kind = request.form.get("type")
    if kind not in ORDER_DOCUMENTS:
        raise RuleError("Choose a document type", 400)
    try:
        stored = save_document(request.files.get("file"), f"order-{order.id}")
    except ValueError as exc:
        raise RuleError(str(exc), 400) from None
    order.documents.append(OrderDocument(type=kind, uploaded_by=g.current_user.id, **stored))
    db.session.flush()
    others = [name for name in ("customer", "supplier") if name != side]
    return _finish(order, side, f"{ORDER_DOCUMENTS[kind]} uploaded", "document_uploaded", others, type=kind)


@bp.get("/<int:order_id>/documents/<int:document_id>/download")
@login_required
def download(order_id, document_id):
    order, _ = _load(order_id)
    return send_document(OrderDocument.query.filter_by(id=document_id, order_id=order.id).first_or_404())
