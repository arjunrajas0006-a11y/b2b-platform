"""Staff check reported payments against the bank statement."""
from flask import Blueprint, g, request

from app.models.order import FAILED, REFUNDED, SUCCEEDED, Order, Payment
from app.utils import audit
from app.utils.decorators import permission_required
from app.utils.errors import invalid
from app.utils.fields import read_choice, read_text
from app.utils.notify import commit, notify_business
from app.utils.pagination import paginate_query
from app.utils.responses import success
from app.utils.validators import json_body

bp = Blueprint("payments", __name__)

RESULTS = {SUCCEEDED: "confirmed", FAILED: "not found", REFUNDED: "refunded"}


def _row(payment):
    order = payment.order
    return {
        **payment.to_dict(), "order_number": order.number, "customer": order.customer.legal_name,
        "supplier": order.supplier.legal_name, "order_status": order.status,
    }


@bp.get("")
@permission_required("payments.confirm")
def list_payments():
    query = Payment.query
    if status := request.args.get("status"):
        query = query.filter_by(status=status)
    items, meta = paginate_query(query.order_by(Payment.id.desc()))
    return success([_row(item) for item in items], meta=meta)


@bp.post("/<int:payment_id>/decision")
@permission_required("payments.confirm")
def decide(payment_id):
    data, errors = json_body(), {}
    status = read_choice(data, "status", errors, RESULTS, "confirm, reject or refund")
    note = read_text(data, "note", errors, "Reason", 500, required=status in (FAILED, REFUNDED)) or None
    invalid(errors)
    found = Payment.query.filter_by(id=payment_id).first_or_404()
    # Lock the order first, like every other order change, then read the payment again.
    order = Order.query.filter_by(id=found.order_id).populate_existing().with_for_update(of=Order).one()
    payment = Payment.query.filter_by(id=payment_id).populate_existing().one()
    payment.change_status(status, g.current_user, note)
    order.close_if_settled(g.current_user)
    audit.record(f"payment.{status.lower()}", "payment", payment.id, order=order.number, amount=str(payment.amount), note=note)
    text = f"{order.number}: payment of ₹{payment.amount} {RESULTS[status]}"
    for business in (order.customer, order.supplier):
        notify_business(business, text, f"/orders/{order.id}")
    commit()
    return success(_row(payment), "Payment updated")
