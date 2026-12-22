"""Quote requests and quotations, from the first draft to the accepted offer.

One set of endpoints serves customers, invited suppliers and staff. _load decides which side the user is on.
"""
from datetime import timedelta
from decimal import Decimal

from flask import Blueprint, abort, g, request
from sqlalchemy import or_

from app.extensions import db
from app.models.base import utcnow
from app.models.business import APPROVED, Business
from app.models.catalogue import Listing, Product
from app.models.order import Order, OrderItem
from app.models.rfq import (
    ACCEPTED, CANCELLED, CLOSED, DRAFT, EXPIRED, OPEN, PAYMENT_TERMS, QUOTATION_LIVE, QUOTATIONS_RECEIVED, REJECTED,
    RFQ_ACTIVE, SENT_TO_SUPPLIERS, SUBMITTED, UNDER_NEGOTIATION, WITHDRAWN,
    Quotation, QuotationItem, QuotationMessage, Rfq, RfqInvite, RfqItem,
)
from app.models.status import StatusEvent
from app.utils import audit
from app.utils.decorators import login_required, permission_required
from app.utils.errors import RuleError, invalid
from app.utils.fields import as_id, read_choice, read_date, read_number, read_text, today
from app.utils.matching import invite, suppliers_for
from app.utils.notify import commit, notify_business, notify_staff
from app.utils.pagination import paginate_query, search_term
from app.utils.responses import success
from app.utils.trade import acting_business_id, can, my_ids, own_business, require_approved
from app.utils.validators import PINCODE_RE, json_body

bp = Blueprint("rfqs", __name__)

MAX_ITEMS = 20
GST_RATES = ("0", "3", "5", "12", "18", "28", "40")


def _expire(*conditions):
    """Close what has passed its date. Runs when requests are read, so no scheduler is needed."""
    late = Quotation.query.join(Rfq).filter(
        Quotation.status.in_(QUOTATION_LIVE), Quotation.valid_until < today(), *conditions
    )
    for quotation in late.with_for_update(of=Quotation, skip_locked=True):
        quotation.change_status(EXPIRED, note="The offer passed its validity date")
    db.session.flush()
    # With a live quotation the customer can still accept after the closing date.
    stale = Rfq.query.filter(
        Rfq.status.in_(RFQ_ACTIVE), Rfq.closes_on < today(),
        ~Rfq.quotations.any(Quotation.status.in_(QUOTATION_LIVE)), *conditions,
    )
    for rfq in stale.with_for_update(of=Rfq, skip_locked=True):
        rfq.change_status(EXPIRED, note="The closing date passed without an open offer")
    db.session.commit()


def _load(rfq_id, lock=False):
    """Return (rfq, side, invite). Anyone else gets 404, which does not confirm that the request exists."""
    query = Rfq.query.filter_by(id=rfq_id)
    rfq = (query.with_for_update(of=Rfq) if lock else query).first_or_404()
    if rfq.business_id in my_ids("customer"):
        return rfq, "customer", None
    if rfq.status != DRAFT:
        if can("trade.view_all"):
            return rfq, "staff", None
        mine = [invite for invite in rfq.invites if invite.business_id in my_ids("supplier")]
        wanted = acting_business_id()
        invite = next((i for i in mine if wanted in (None, i.business_id)), None)
        if invite:
            return rfq, "supplier", invite
    abort(404)


def _as(side, rfq_id, lock=True):
    rfq, actual, invite = _load(rfq_id, lock)
    if actual != side:
        raise RuleError("You do not have permission to do this", 403)
    return rfq, invite


def _detail(rfq, side, invite=None):
    data = {**rfq.to_dict(), "side": side, "history": rfq.history(), "is_quotable": _quotable(rfq)}
    if side == "supplier":
        # Suppliers see where the goods go, but the customer's name and competing offers stay hidden.
        for hidden in ("business_id", "delivery_address"):
            data.pop(hidden)
        own = next((q for q in rfq.quotations if q.business_id == invite.business_id), None)
        listings = Listing.query.filter(
            Listing.business_id == invite.business_id, Listing.is_active,
            Listing.product_id.in_([item.product_id for item in rfq.items]),
        )
        data.update(
            supplier_id=invite.business_id, supplier=invite.business.legal_name,
            has_declined=invite.declined_at is not None, quotation=own.to_dict() if own else None,
            listings=[listing.to_dict() for listing in listings],
        )
    else:
        data["business"] = rfq.business.legal_name
        data["quotations"] = [q.to_dict() for q in rfq.quotations if q.status != WITHDRAWN]
        data["invited_count"] = len(rfq.invites)
        data["can_edit"] = side == "customer" and rfq.status == DRAFT
        data["is_verified"] = rfq.business.status == APPROVED
    if side == "staff":
        data["invites"] = [
            {"id": i.id, "supplier": i.business.legal_name, "declined": i.declined_at is not None} for i in rfq.invites
        ]
        data["can_invite"] = can("trade.manage") and _quotable(rfq)
    order = Order.query.filter_by(rfq_id=rfq.id).first()
    if order and (side != "supplier" or order.supplier_id == invite.business_id):
        data["order"] = {"id": order.id, "number": order.number}
    return data


def _quotable(rfq):
    return rfq.status in RFQ_ACTIVE and rfq.closes_on >= today()


def _matches(term):
    """Search by number (RFQ-00012 or 12), product or delivery city."""
    like = {"escape": "\\"}
    digits = term.upper().removeprefix("RFQ-").lstrip("0")
    return or_(
        Rfq.id == (int(digits) if digits.isascii() and digits.isdigit() and len(digits) < 10 else 0),
        Rfq.delivery_city.ilike(f"%{term}%", **like),
        Rfq.items.any(RfqItem.product.has(
            or_(Product.name.ilike(f"%{term}%", **like), Product.group_name.ilike(f"%{term}%", **like))
        )),
    )


# Requests

@bp.get("")
@login_required
def list_rfqs():
    status = request.args.get("status")
    if can("trade.sell"):
        ids = my_ids("supplier")
        _expire(Rfq.invites.any(RfqInvite.business_id.in_(ids)))
        query = RfqInvite.query.join(RfqInvite.rfq).filter(RfqInvite.business_id.in_(ids), Rfq.status != DRAFT)
        if status:
            query = query.filter(Rfq.status == status)
        if term := search_term():
            query = query.filter(_matches(term))
        invites, meta = paginate_query(query.order_by(RfqInvite.id.desc()))
        rows = []
        for invite in invites:
            rfq = invite.rfq
            own = next((q for q in rfq.quotations if q.business_id == invite.business_id), None)
            rows.append({
                "id": invite.id, "rfq_id": rfq.id, "business_id": invite.business_id, "number": rfq.number,
                "summary": rfq.to_dict()["summary"], "place": rfq.delivery_city, "party": invite.business.legal_name,
                "closes_on": rfq.closes_on.isoformat(), "status": rfq.status,
                "is_quotable": _quotable(rfq),
                "quotation_status": own.status if own else "DECLINED" if invite.declined_at else None,
            })
        return success(rows, meta=meta)

    if can("trade.buy"):
        scope = Rfq.business_id.in_(my_ids("customer"))
    elif can("trade.view_all"):
        scope = Rfq.status != DRAFT
    else:
        raise RuleError("You do not have permission to access this resource", 403)
    _expire(scope)
    query = Rfq.query.filter(scope)
    if status:
        query = query.filter(Rfq.status == status)
    if term := search_term():
        query = query.filter(_matches(term))
    items, meta = paginate_query(query.order_by(Rfq.id.desc()))
    return success([{
        "id": r.id, "rfq_id": r.id, "number": r.number, "summary": r.to_dict()["summary"], "place": r.delivery_city,
        "party": r.business.legal_name, "closes_on": r.closes_on.isoformat(), "status": r.status,
        "quotation_count": sum(q.status in QUOTATION_LIVE + (ACCEPTED,) for q in r.quotations),
    } for r in items], meta=meta)


@bp.get("/<int:rfq_id>")
@login_required
def get_rfq(rfq_id):
    _expire(Rfq.id == rfq_id)
    return success(_detail(*_load(rfq_id)))


@bp.post("")
@permission_required("trade.buy")
def create_rfq():
    data = json_body()
    business = own_business(data.get("business_id"), "customer")
    rfq = Rfq(business=business, status=DRAFT)
    _fill(rfq, data)
    db.session.add(rfq)
    rfq.record_start(g.current_user)
    audit.record("rfq.created", "rfq", rfq.id)
    if data.get("submit") is True:
        _submit(rfq)
    commit()
    return success(_detail(rfq, "customer"), "Quote request saved", 201)


@bp.put("/<int:rfq_id>")
@permission_required("trade.buy")
def update_rfq(rfq_id):
    rfq, _ = _as("customer", rfq_id)
    if rfq.status != DRAFT:
        raise RuleError("Suppliers can already see this request, so it can no longer be changed.")
    data = json_body()
    _fill(rfq, data)
    db.session.flush()
    if data.get("submit") is True:
        _submit(rfq)
    commit()
    return success(_detail(rfq, "customer"), "Quote request saved")


def _fill(rfq, data):
    errors = {}
    rfq.delivery_address = read_text(data, "delivery_address", errors, "Delivery address", 300)
    rfq.delivery_city = read_text(data, "delivery_city", errors, "City", 100)
    rfq.delivery_state = read_text(data, "delivery_state", errors, "State", 100)
    rfq.delivery_pincode = read_text(data, "delivery_pincode", errors, "PIN code", 6)
    if "delivery_pincode" not in errors and not PINCODE_RE.fullmatch(rfq.delivery_pincode):
        errors["delivery_pincode"] = "Enter a valid 6-digit PIN code"
    rfq.closes_on = read_date(
        data, "closes_on", errors, "Last day for quotations", today(), today() + timedelta(days=90)
    )
    rfq.required_by = read_date(data, "required_by", errors, "Required date", rfq.closes_on or today())
    rfq.payment_terms = read_choice(data, "payment_terms", errors, PAYMENT_TERMS, "payment terms")
    rfq.note = read_text(data, "note", errors, "Note", 2000, required=False) or None

    rows = data.get("items")
    rows = [row for row in rows if isinstance(row, dict)] if isinstance(rows, list) else []
    if not 1 <= len(rows) <= MAX_ITEMS:
        errors["items"] = f"Add between 1 and {MAX_ITEMS} products"
    ids = [as_id(row.get("product_id")) for row in rows]
    products = {p.id: p for p in Product.query.filter(Product.id.in_(ids), Product.is_active)}
    items = []
    for index, row in enumerate(rows[:MAX_ITEMS]):
        found = {}
        product = products.get(as_id(row.get("product_id")))
        if not product:
            found["product_id"] = "Choose a product"
        grade = read_text(row, "grade", found, "Grade", 120, required=False)
        quantity = read_number(row, "quantity", found, "Quantity", places=3, above=True)
        errors.update({f"items.{index}.{field}": message for field, message in found.items()})
        if not found:
            items.append(RfqItem(product=product, grade=grade, quantity=quantity))
    invalid(errors)
    rfq.items = items


def _submit(rfq):
    """Publish the request to every verified supplier that lists one of its products."""
    require_approved(rfq.business)
    rfq.change_status(OPEN, g.current_user)
    audit.record("rfq.submitted", "rfq", rfq.id)
    suppliers = suppliers_for(rfq)
    for supplier in suppliers:
        invite(rfq, supplier)
    if not suppliers:
        notify_staff("trade.manage", f"{rfq.number} has no matching supplier. Invite one.", f"/rfqs/{rfq.id}")


@bp.delete("/<int:rfq_id>")
@permission_required("trade.buy")
def delete_rfq(rfq_id):
    rfq, _ = _as("customer", rfq_id)
    if rfq.status != DRAFT:
        raise RuleError("Suppliers already received this request. Cancel it instead.")
    StatusEvent.query.filter_by(entity_type="rfq", entity_id=rfq.id).delete()
    audit.record("rfq.deleted", "rfq", rfq.id)
    db.session.delete(rfq)
    commit()
    return success({"id": rfq_id}, "Draft deleted")


@bp.post("/<int:rfq_id>/submit")
@permission_required("trade.buy")
def submit_rfq(rfq_id):
    rfq, _ = _as("customer", rfq_id)
    if rfq.closes_on < today():
        raise RuleError("The last day for quotations has passed. Edit the request first.")
    if not all(item.product.is_active for item in rfq.items):
        raise RuleError("A product in this request is no longer available. Edit the request first.")
    _submit(rfq)
    commit()
    return success(_detail(rfq, "customer"), "Quote request sent")


@bp.post("/<int:rfq_id>/cancel")
@permission_required("trade.buy")
def cancel_rfq(rfq_id):
    rfq, _ = _as("customer", rfq_id)
    rfq.change_status(CANCELLED, g.current_user)
    for quotation in rfq.quotations:
        if quotation.status in QUOTATION_LIVE:
            quotation.change_status(REJECTED, g.current_user, "The customer cancelled the request")
            notify_business(quotation.business, f"{rfq.number} was cancelled by the customer", _supplier_link(quotation))
    audit.record("rfq.cancelled", "rfq", rfq.id)
    commit()
    return success(_detail(rfq, "customer"), "Quote request cancelled")


# Staff

@bp.get("/<int:rfq_id>/suppliers")
@permission_required("trade.manage")
def available_suppliers(rfq_id):
    rfq, _ = _as("staff", rfq_id, lock=False)
    invited = [invite.business_id for invite in rfq.invites]
    query = Business.query.filter(
        Business.kind == "supplier", Business.status == APPROVED, Business.id.not_in(invited)
    )
    return success([{"id": b.id, "name": b.legal_name, "city": b.city} for b in query.order_by(Business.legal_name)])


@bp.post("/<int:rfq_id>/invites")
@permission_required("trade.manage")
def invite_supplier(rfq_id):
    rfq, _ = _as("staff", rfq_id)
    if not _quotable(rfq):
        raise RuleError("This request is no longer open for quotations.")
    supplier = Business.query.filter_by(
        id=as_id(json_body().get("business_id")), kind="supplier", status=APPROVED
    ).first()
    invalid({} if supplier else {"business_id": "Choose a verified supplier"})
    if any(invite.business_id == supplier.id for invite in rfq.invites):
        raise RuleError("This supplier is already invited.")
    invite(rfq, supplier)
    audit.record("rfq.supplier_invited", "rfq", rfq.id, supplier=supplier.legal_name)
    commit()
    return success(_detail(rfq, "staff"), "Supplier invited")


# Supplier

def _supplier_link(quotation):
    return f"/rfqs/{quotation.rfq_id}?business_id={quotation.business_id}"


@bp.put("/<int:rfq_id>/quotation")
@permission_required("trade.sell")
def save_quotation(rfq_id):
    """Send the first offer or revise it. Every product must be priced, so offers can be compared."""
    rfq, invite = _as("supplier", rfq_id)
    if not _quotable(rfq):
        raise RuleError("This request is no longer open for quotations.")
    data, errors = json_body(), {}
    freight = read_number(data, "freight", errors, "Freight")
    delivery_days = read_number(data, "delivery_days", errors, "Delivery time", places=0, minimum="1", maximum="365")
    valid_until = read_date(data, "valid_until", errors, "Valid until", today(), today() + timedelta(days=180))
    payment_terms = read_choice(data, "payment_terms", errors, PAYMENT_TERMS, "payment terms")
    note = read_text(data, "note", errors, "Note", 2000, required=False) or None

    rows = data.get("items") if isinstance(data.get("items"), list) else []
    given = {as_id(row.get("rfq_item_id")): row for row in rows if isinstance(row, dict)}
    listings = {listing.id: listing for listing in Listing.query.filter_by(business_id=invite.business_id)}
    lines = []
    for item in rfq.items:
        row, found = given.get(item.id, {}), {}
        price = read_number(row, "price", found, "Price", above=True)
        gst_rate = read_choice(row, "gst_rate", found, GST_RATES, "a GST rate")
        listing = None
        if row.get("listing_id"):
            listing = listings.get(as_id(row["listing_id"]))
            if not listing or listing.product_id != item.product_id:
                found["listing_id"] = "Choose one of your listings for this product"
        errors.update({f"items.{item.id}.{field}": message for field, message in found.items()})
        if not found:
            lines.append((item, price, gst_rate, listing))
    invalid(errors)

    quotation = Quotation.query.filter_by(rfq_id=rfq.id, business_id=invite.business_id).first()
    is_new = quotation is None
    if is_new:
        quotation = Quotation(rfq=rfq, business=invite.business, status=SUBMITTED)
    elif quotation.status in (ACCEPTED, REJECTED):
        raise RuleError("The customer already decided on this quotation.")
    else:
        quotation.revision += 1
        if quotation.status != SUBMITTED:
            quotation.change_status(SUBMITTED, g.current_user, f"Revision {quotation.revision}")
    quotation.freight, quotation.delivery_days, quotation.valid_until = freight, int(delivery_days), valid_until
    quotation.payment_terms, quotation.note = payment_terms, note
    old = {line.rfq_item_id: line for line in quotation.items}
    for item, price, gst_rate, listing in lines:
        line = old.get(item.id)
        if line is None:
            line = QuotationItem(rfq_item=item)
            quotation.items.append(line)
        line.price, line.gst_rate, line.listing_id = price, Decimal(gst_rate), listing and listing.id
    db.session.add(quotation)
    if is_new:
        quotation.record_start(g.current_user)
    invite.declined_at = None
    if rfq.status in (OPEN, SENT_TO_SUPPLIERS):
        rfq.change_status(QUOTATIONS_RECEIVED, g.current_user)
    db.session.flush()
    audit.record(
        "quotation.submitted" if is_new else "quotation.revised", "quotation", quotation.id,
        total=str(quotation.totals()["total"]), revision=quotation.revision,
    )
    verb = "New" if is_new else "Revised"
    notify_business(rfq.business, f"{verb} quotation for {rfq.number} from {invite.business.legal_name}", f"/rfqs/{rfq.id}")
    commit()
    return success(_detail(rfq, "supplier", invite), "Quotation sent")


@bp.post("/<int:rfq_id>/withdraw")
@permission_required("trade.sell")
def withdraw_quotation(rfq_id):
    rfq, invite = _as("supplier", rfq_id)
    quotation = Quotation.query.filter_by(rfq_id=rfq.id, business_id=invite.business_id).first_or_404()
    quotation.change_status(WITHDRAWN, g.current_user)
    audit.record("quotation.withdrawn", "quotation", quotation.id)
    notify_business(rfq.business, f"{invite.business.legal_name} withdrew its quotation for {rfq.number}", f"/rfqs/{rfq.id}")
    commit()
    return success(_detail(rfq, "supplier", invite), "Quotation withdrawn")


@bp.post("/<int:rfq_id>/decline")
@permission_required("trade.sell")
def decline_rfq(rfq_id):
    rfq, invite = _as("supplier", rfq_id)
    if any(q.business_id == invite.business_id and q.status in QUOTATION_LIVE for q in rfq.quotations):
        raise RuleError("Withdraw your quotation first.")
    invite.declined_at = utcnow()
    commit()
    return success(_detail(rfq, "supplier", invite), "Enquiry declined")


# Negotiation and decision

@bp.post("/<int:rfq_id>/quotations/<int:quotation_id>/messages")
@login_required
def send_message(rfq_id, quotation_id):
    """A customer message asks for a better offer; the supplier answers here or by revising the quotation."""
    rfq, side, invite = _load(rfq_id, lock=True)
    quotation = Quotation.query.filter_by(id=quotation_id, rfq_id=rfq.id).first_or_404()
    if side == "staff":
        raise RuleError("Only the customer and the supplier can negotiate", 403)
    if side == "supplier" and quotation.business_id != invite.business_id:
        abort(404)
    if quotation.status not in QUOTATION_LIVE:
        raise RuleError("This quotation is no longer open.")
    errors = {}
    body = read_text(json_body(), "body", errors, "Message", 2000)
    invalid(errors)
    quotation.messages.append(QuotationMessage(side=side, body=body, actor_id=g.current_user.id))
    if side == "customer":
        if quotation.status == SUBMITTED:
            quotation.change_status(UNDER_NEGOTIATION, g.current_user)
        notify_business(quotation.business, f"The customer replied to your quotation for {rfq.number}", _supplier_link(quotation))
    else:
        notify_business(rfq.business, f"{quotation.business.legal_name} replied on {rfq.number}", f"/rfqs/{rfq.id}")
    db.session.flush()
    commit()
    return success(_detail(rfq, side, invite), "Message sent")


@bp.post("/<int:rfq_id>/quotations/<int:quotation_id>/accept")
@permission_required("trade.buy")
def accept_quotation(rfq_id, quotation_id):
    """Accept one offer: creates the purchase order and rejects the others. The locked request prevents duplicates."""
    rfq, _ = _as("customer", rfq_id)
    chosen = Quotation.query.filter_by(id=quotation_id, rfq_id=rfq.id).first_or_404()
    if chosen.valid_until < today():
        raise RuleError("This quotation has expired. Ask the supplier to renew it.")
    # The customer must accept the offer they were looking at, not one revised a moment ago.
    if json_body().get("revision") != chosen.revision:
        raise RuleError("The supplier has just revised this quotation. Check the new offer first.")
    chosen.change_status(ACCEPTED, g.current_user)
    rfq.change_status(CLOSED, g.current_user)
    for other in rfq.quotations:
        if other.id != chosen.id and other.status in QUOTATION_LIVE:
            other.change_status(REJECTED, g.current_user, "The customer chose another offer")
            notify_business(other.business, f"Your quotation for {rfq.number} was not chosen", _supplier_link(other))

    totals = chosen.totals()
    order = Order(
        quotation_id=chosen.id, rfq_id=rfq.id, customer_id=rfq.business_id, supplier_id=chosen.business_id,
        delivery_address=f"{rfq.delivery_address}, {rfq.delivery_city}, {rfq.delivery_state} {rfq.delivery_pincode}",
        payment_terms=chosen.payment_terms, expected_on=today() + timedelta(days=chosen.delivery_days),
        freight=chosen.freight, **totals,
        items=[OrderItem(
            product_id=line.rfq_item.product_id, listing_id=line.listing_id, quantity=line.rfq_item.quantity,
            description=" ".join(filter(None, [line.rfq_item.product.label, line.rfq_item.grade])),
            unit=line.rfq_item.product.unit, price=line.price, gst_rate=line.gst_rate,
        ) for line in chosen.items],
    )
    db.session.add(order)
    order.record_start(g.current_user)
    audit.record("order.created", "order", order.id, rfq=rfq.number, total=str(order.total))
    notify_business(chosen.business, f"New purchase order {order.number}. Please confirm it.", f"/orders/{order.id}")
    commit()
    return success({"order_id": order.id}, f"Purchase order {order.number} created", 201)
