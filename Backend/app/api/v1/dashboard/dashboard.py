from flask import Blueprint
from sqlalchemy import func

from app.extensions import db
from app.models.business import APPROVED, SUBMITTED, UNDER_REVIEW, Business
from app.models.order import CANCELLED, DELIVERED, ORDER_ACTIVE, PENDING, Order, Payment
from app.models.rfq import DRAFT, OPEN, QUOTATIONS_RECEIVED, RFQ_ACTIVE, Rfq
from app.models.user import User
from app.utils.decorators import permission_required
from app.utils.responses import success

bp = Blueprint("dashboard", __name__)


@bp.get("/summary")
@permission_required("dashboard.view")
def summary():
    rows = db.session.query(Business.kind, Business.status, func.count()).group_by(
        Business.kind, Business.status
    ).all()

    def total(kind=None, statuses=None):
        return sum(n for k, s, n in rows if kind in (None, k) and (statuses is None or s in statuses))

    return success({
        "total_customers": total("customer"),
        "total_suppliers": total("supplier"),
        "pending_verifications": total(statuses={SUBMITTED, UNDER_REVIEW}),
        "approved_businesses": total(statuses={APPROVED}),
        "active_users": User.query.filter_by(is_active=True).count(),
    })


@bp.get("/trade")
@permission_required("trade.view_all")
def trade():
    """Trading figures. Percentages are null until there is something to measure."""
    rfqs = dict(db.session.query(Rfq.status, func.count()).filter(Rfq.status != DRAFT).group_by(Rfq.status).all())
    orders = dict(db.session.query(Order.status, func.count()).group_by(Order.status).all())
    value = db.session.query(func.coalesce(func.sum(Order.total), 0)).filter(Order.status != CANCELLED).scalar()
    delivered = Order.query.filter(Order.delivered_on.is_not(None))
    on_time = delivered.filter(Order.delivered_on <= Order.expected_on).count()

    def percent(part, whole):
        return round(100 * part / whole) if whole else None

    return success({
        "rfqs_active": sum(rfqs.get(status, 0) for status in RFQ_ACTIVE),
        "rfqs_without_supplier": rfqs.get(OPEN, 0),
        "rfqs_quoted": rfqs.get(QUOTATIONS_RECEIVED, 0),
        "orders_active": sum(orders.get(status, 0) for status in ORDER_ACTIVE if status != DELIVERED),
        "orders_awaiting_payment": orders.get(DELIVERED, 0),
        "payments_pending": Payment.query.filter_by(status=PENDING).count(),
        "order_value": str(value),
        "conversion": percent(sum(orders.values()), sum(rfqs.values())),
        "on_time": percent(on_time, delivered.count()),
    })
