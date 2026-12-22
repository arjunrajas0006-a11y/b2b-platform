"""Figures and next steps on the customer and supplier home pages."""
from sqlalchemy import func

from app.api.v1.dashboard.dashboard import bp
from app.extensions import db
from app.models.catalogue import Listing
from app.models.order import CANCELLED, DELIVERED, DISPATCHED, ORDER_ACTIVE, SENT, Order
from app.models.rfq import (
    DRAFT, OPEN, QUOTATION_LIVE, QUOTATIONS_RECEIVED, RFQ_ACTIVE, SENT_TO_SUPPLIERS, Quotation, Rfq, RfqInvite,
)
from app.utils.decorators import permission_required
from app.utils.fields import today
from app.utils.responses import success
from app.utils.trade import my_ids


def _orders(scope):
    counts = dict(db.session.query(Order.status, func.count()).filter(scope).group_by(Order.status).all())
    total = db.session.query(func.coalesce(func.sum(Order.total), 0)).filter(scope, Order.status != CANCELLED).scalar()
    return {
        "orders": sum(counts.values()), "orders_active": sum(counts.get(s, 0) for s in ORDER_ACTIVE if s != DELIVERED),
        "orders_sent": counts.get(SENT, 0), "orders_dispatched": counts.get(DISPATCHED, 0),
        "orders_unsettled": counts.get(DELIVERED, 0), "order_value": str(total),
    }


@bp.get("/customer")
@permission_required("trade.buy")
def customer_portal():
    ids = my_ids("customer")
    rfqs = dict(db.session.query(Rfq.status, func.count()).filter(Rfq.business_id.in_(ids)).group_by(Rfq.status).all())
    return success({
        "rfqs": sum(rfqs.values()), "rfqs_draft": rfqs.get(DRAFT, 0),
        "rfqs_waiting": rfqs.get(OPEN, 0) + rfqs.get(SENT_TO_SUPPLIERS, 0),
        "rfqs_quoted": rfqs.get(QUOTATIONS_RECEIVED, 0), **_orders(Order.customer_id.in_(ids)),
    })


@bp.get("/supplier")
@permission_required("trade.sell")
def supplier_portal():
    ids = my_ids("supplier")
    listings = Listing.query.filter(Listing.business_id.in_(ids))
    answered = db.session.query(Quotation.id).filter(
        Quotation.rfq_id == RfqInvite.rfq_id, Quotation.business_id == RfqInvite.business_id
    ).exists()
    return success({
        "listings": listings.count(),
        "listings_low": listings.filter(Listing.is_active, Listing.stock < Listing.min_quantity).count(),
        "enquiries_new": RfqInvite.query.join(RfqInvite.rfq).filter(
            RfqInvite.business_id.in_(ids), RfqInvite.declined_at.is_(None), Rfq.status.in_(RFQ_ACTIVE),
            Rfq.closes_on >= today(), ~answered,
        ).count(),
        "quotations_live": Quotation.query.filter(
            Quotation.business_id.in_(ids), Quotation.status.in_(QUOTATION_LIVE)
        ).count(),
        **_orders(Order.supplier_id.in_(ids)),
    })
