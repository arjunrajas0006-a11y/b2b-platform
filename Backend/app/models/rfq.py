from app.extensions import db
from app.models.base import BaseModel, utcnow
from app.models.status import HasStatus
from app.utils.money import line_amounts, rupees

DRAFT, OPEN, SENT_TO_SUPPLIERS = "DRAFT", "OPEN", "SENT_TO_SUPPLIERS"
QUOTATIONS_RECEIVED, CLOSED = "QUOTATIONS_RECEIVED", "CLOSED"
EXPIRED, CANCELLED = "EXPIRED", "CANCELLED"
SUBMITTED, UNDER_NEGOTIATION = "SUBMITTED", "UNDER_NEGOTIATION"
ACCEPTED, REJECTED, WITHDRAWN = "ACCEPTED", "REJECTED", "WITHDRAWN"

RFQ_ACTIVE = (OPEN, SENT_TO_SUPPLIERS, QUOTATIONS_RECEIVED)
QUOTATION_LIVE = (SUBMITTED, UNDER_NEGOTIATION)

# Value: (label, days until payment is due after the invoice date)
PAYMENT_TERMS = {
    "advance": ("100% advance", 0),
    "on_delivery": ("On delivery", 0),
    "net_15": ("15 days after invoice", 15),
    "net_30": ("30 days after invoice", 30),
    "net_45": ("45 days after invoice", 45),
}


class Rfq(BaseModel, HasStatus):
    """A customer's request for quotations."""

    __tablename__ = "rfqs"
    ENTITY = "rfq"
    TRANSITIONS = {
        DRAFT: {OPEN, CANCELLED},
        OPEN: {SENT_TO_SUPPLIERS, EXPIRED, CANCELLED},  # OPEN: no supplier matched yet, staff invite one
        SENT_TO_SUPPLIERS: {QUOTATIONS_RECEIVED, EXPIRED, CANCELLED},
        QUOTATIONS_RECEIVED: {CLOSED, EXPIRED, CANCELLED},
        CLOSED: set(), EXPIRED: set(), CANCELLED: set(),
    }
    business_id = db.Column(db.Integer, db.ForeignKey("businesses.id"), nullable=False, index=True)
    status = db.Column(db.String(30), nullable=False, default=DRAFT, index=True)
    delivery_address = db.Column(db.String(300), nullable=False)
    delivery_city = db.Column(db.String(100), nullable=False)
    delivery_state = db.Column(db.String(100), nullable=False)
    delivery_pincode = db.Column(db.String(6), nullable=False)
    required_by = db.Column(db.Date, nullable=False)
    closes_on = db.Column(db.Date, nullable=False)  # last day suppliers can quote
    payment_terms = db.Column(db.String(20), nullable=False)
    note = db.Column(db.Text)

    business = db.relationship("Business")
    items = db.relationship("RfqItem", order_by="RfqItem.id", cascade="all, delete-orphan")
    invites = db.relationship("RfqInvite", order_by="RfqInvite.id", cascade="all, delete-orphan")
    quotations = db.relationship("Quotation", order_by="Quotation.id", back_populates="rfq")

    @property
    def number(self):
        return f"RFQ-{self.id:05d}"

    def to_dict(self):
        return {
            **super().to_dict(), "number": self.number, "payment_terms_label": PAYMENT_TERMS[self.payment_terms][0],
            "summary": ", ".join(item.product.label for item in self.items), "items": [i.to_dict() for i in self.items],
        }


class RfqItem(db.Model):
    __tablename__ = "rfq_items"
    id = db.Column(db.Integer, primary_key=True)
    rfq_id = db.Column(db.Integer, db.ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    grade = db.Column(db.String(120), nullable=False, default="")
    quantity = db.Column(db.Numeric(14, 3), nullable=False)

    product = db.relationship("Product")

    def to_dict(self):
        return {
            "id": self.id, "product_id": self.product_id, "product": self.product.label, "unit": self.product.unit,
            "grade": self.grade, "quantity": str(self.quantity),
        }


class RfqInvite(db.Model):
    """A supplier that may see and quote on a request."""

    __tablename__ = "rfq_invites"
    __table_args__ = (db.UniqueConstraint("rfq_id", "business_id", name="uq_rfq_invites_supplier"),)
    id = db.Column(db.Integer, primary_key=True)
    rfq_id = db.Column(db.Integer, db.ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False)
    business_id = db.Column(db.Integer, db.ForeignKey("businesses.id"), nullable=False, index=True)
    declined_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    rfq = db.relationship("Rfq", overlaps="invites")
    business = db.relationship("Business")


class Quotation(BaseModel, HasStatus):
    """One supplier's offer. Revisions update it and raise `revision`; messages keep the negotiation."""

    __tablename__ = "quotations"
    __table_args__ = (db.UniqueConstraint("rfq_id", "business_id", name="uq_quotations_supplier"),)
    ENTITY = "quotation"
    TRANSITIONS = {
        SUBMITTED: {UNDER_NEGOTIATION, ACCEPTED, REJECTED, EXPIRED, WITHDRAWN},
        UNDER_NEGOTIATION: {SUBMITTED, ACCEPTED, REJECTED, EXPIRED, WITHDRAWN},
        EXPIRED: {SUBMITTED},  # a supplier may renew an offer while the request is still open
        WITHDRAWN: {SUBMITTED},
        ACCEPTED: set(), REJECTED: set(),
    }
    rfq_id = db.Column(db.Integer, db.ForeignKey("rfqs.id"), nullable=False)
    business_id = db.Column(db.Integer, db.ForeignKey("businesses.id"), nullable=False, index=True)
    status = db.Column(db.String(30), nullable=False, default=SUBMITTED, index=True)
    revision = db.Column(db.Integer, nullable=False, default=1)
    freight = db.Column(db.Numeric(14, 2), nullable=False, default=0)  # including its GST
    delivery_days = db.Column(db.Integer, nullable=False)
    valid_until = db.Column(db.Date, nullable=False)
    payment_terms = db.Column(db.String(20), nullable=False)
    note = db.Column(db.Text)

    rfq = db.relationship("Rfq", back_populates="quotations")
    business = db.relationship("Business")
    items = db.relationship("QuotationItem", order_by="QuotationItem.rfq_item_id", cascade="all, delete-orphan")
    messages = db.relationship("QuotationMessage", order_by="QuotationMessage.id", cascade="all, delete-orphan")

    def totals(self):
        lines = [line_amounts(i.rfq_item.quantity, i.price, i.gst_rate) for i in self.items]
        subtotal, tax = sum(net for net, _ in lines), sum(gst for _, gst in lines)
        return {"subtotal": subtotal, "tax": tax, "total": rupees(subtotal + tax + self.freight)}

    def to_dict(self):
        return {
            **super().to_dict(), "supplier": self.business.trade_name or self.business.legal_name,
            "supplier_city": self.business.city, "payment_terms_label": PAYMENT_TERMS[self.payment_terms][0],
            **{name: str(value) for name, value in self.totals().items()},
            "items": [item.to_dict() for item in self.items],
            "messages": [message.to_dict() for message in self.messages],
        }


class QuotationItem(db.Model):
    __tablename__ = "quotation_items"
    __table_args__ = (db.UniqueConstraint("quotation_id", "rfq_item_id", name="uq_quotation_items_line"),)
    id = db.Column(db.Integer, primary_key=True)
    quotation_id = db.Column(db.Integer, db.ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False)
    rfq_item_id = db.Column(db.Integer, db.ForeignKey("rfq_items.id"), nullable=False)
    listing_id = db.Column(db.Integer, db.ForeignKey("listings.id"))  # stock is taken from here on confirmation
    price = db.Column(db.Numeric(14, 2), nullable=False)
    gst_rate = db.Column(db.Numeric(5, 2), nullable=False)

    rfq_item = db.relationship("RfqItem")
    listing = db.relationship("Listing")

    def to_dict(self):
        return {
            "image_url": self.listing.image_url if self.listing else None,
            "rfq_item_id": self.rfq_item_id, "listing_id": self.listing_id, "price": str(self.price),
            "gst_rate": f"{self.gst_rate.normalize():f}",
            "amount": str(line_amounts(self.rfq_item.quantity, self.price, self.gst_rate)[0]),
        }


class QuotationMessage(db.Model):
    __tablename__ = "quotation_messages"
    id = db.Column(db.Integer, primary_key=True)
    quotation_id = db.Column(
        db.Integer, db.ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    side = db.Column(db.String(20), nullable=False)  # customer or supplier
    body = db.Column(db.Text, nullable=False)
    actor_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {"id": self.id, "side": self.side, "body": self.body, "created_at": self.created_at.isoformat()}
