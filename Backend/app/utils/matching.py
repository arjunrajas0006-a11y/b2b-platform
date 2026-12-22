"""Bring quote requests and suppliers together."""
from flask import g

from app.extensions import db
from app.models.business import APPROVED, Business
from app.models.catalogue import Listing
from app.models.rfq import OPEN, RFQ_ACTIVE, SENT_TO_SUPPLIERS, Rfq, RfqInvite, RfqItem
from app.utils.fields import today
from app.utils.notify import notify_business


def invite(rfq, supplier):
    rfq.invites.append(RfqInvite(business=supplier))
    if rfq.status == OPEN:
        rfq.change_status(SENT_TO_SUPPLIERS, g.current_user)
    notify_business(
        supplier, f"New enquiry {rfq.number} for {supplier.legal_name}", f"/rfqs/{rfq.id}?business_id={supplier.id}"
    )


def suppliers_for(rfq):
    """Every verified supplier that lists one of the requested products."""
    products = [item.product.id for item in rfq.items]
    return Business.query.filter(
        Business.kind == "supplier", Business.status == APPROVED,
        Business.id.in_(db.session.query(Listing.business_id).filter(
            Listing.is_active, Listing.product_id.in_(products)
        )),
    ).all()


def match_supplier(supplier):
    """Send the open requests to a supplier that was just verified or listed something new."""
    if supplier.status != APPROVED or supplier.kind != "supplier":
        return
    products = db.session.query(Listing.product_id).filter(Listing.business_id == supplier.id, Listing.is_active)
    waiting = Rfq.query.filter(
        Rfq.status.in_(RFQ_ACTIVE), Rfq.closes_on >= today(),
        Rfq.items.any(RfqItem.product_id.in_(products)), ~Rfq.invites.any(RfqInvite.business_id == supplier.id),
    )
    for rfq in waiting.order_by(Rfq.id).with_for_update(of=Rfq).all():
        invite(rfq, supplier)
