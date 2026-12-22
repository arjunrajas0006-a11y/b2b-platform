from app.extensions import db
from app.models.base import BaseModel, utcnow
from app.models.rfq import PAYMENT_TERMS
from app.models.status import HasStatus
from app.utils.money import line_amounts

SENT, SUPPLIER_CONFIRMED, IN_FULFILMENT = "SENT", "SUPPLIER_CONFIRMED", "IN_FULFILMENT"
DISPATCHED, DELIVERED, CLOSED, CANCELLED = "DISPATCHED", "DELIVERED", "CLOSED", "CANCELLED"
IN_TRANSIT, OUT_FOR_DELIVERY, DELAYED = "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELAYED"
PENDING, SUCCEEDED, FAILED, REFUNDED = "PENDING", "SUCCEEDED", "FAILED", "REFUNDED"

ORDER_ACTIVE = (SENT, SUPPLIER_CONFIRMED, IN_FULFILMENT, DISPATCHED, DELIVERED)
TRACKING_STATUSES = (IN_TRANSIT, OUT_FOR_DELIVERY, DELAYED)
PAYMENT_METHODS = {"bank_transfer": "Bank transfer (NEFT/RTGS/IMPS)", "upi": "UPI", "cheque": "Cheque"}
ORDER_DOCUMENTS = {
    "invoice": "Invoice", "lorry_receipt": "Lorry receipt / e-way bill", "test_certificate": "Test certificate",
    "delivery_proof": "Proof of delivery",
}


class Order(BaseModel, HasStatus):
    """A purchase order, created when a customer accepts a quotation. Prices are copied and never change."""

    __tablename__ = "orders"
    ENTITY = "order"
    TRANSITIONS = {
        SENT: {SUPPLIER_CONFIRMED, CANCELLED},
        SUPPLIER_CONFIRMED: {IN_FULFILMENT, CANCELLED},
        IN_FULFILMENT: {DISPATCHED, CANCELLED},
        DISPATCHED: {DELIVERED},
        DELIVERED: {CLOSED},  # when the invoice is fully paid
        CLOSED: set(), CANCELLED: set(),
    }
    quotation_id = db.Column(db.Integer, db.ForeignKey("quotations.id"), nullable=False, unique=True)
    rfq_id = db.Column(db.Integer, db.ForeignKey("rfqs.id"), nullable=False, unique=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("businesses.id"), nullable=False, index=True)
    supplier_id = db.Column(db.Integer, db.ForeignKey("businesses.id"), nullable=False, index=True)
    status = db.Column(db.String(30), nullable=False, default=SENT, index=True)
    delivery_address = db.Column(db.String(600), nullable=False)
    payment_terms = db.Column(db.String(20), nullable=False)
    expected_on = db.Column(db.Date, nullable=False)
    delivered_on = db.Column(db.Date)
    received_by = db.Column(db.String(150))
    subtotal = db.Column(db.Numeric(16, 2), nullable=False)
    tax = db.Column(db.Numeric(16, 2), nullable=False)
    freight = db.Column(db.Numeric(14, 2), nullable=False)
    total = db.Column(db.Numeric(16, 2), nullable=False)

    customer = db.relationship("Business", foreign_keys=[customer_id])
    supplier = db.relationship("Business", foreign_keys=[supplier_id])
    items = db.relationship("OrderItem", order_by="OrderItem.id", cascade="all, delete-orphan")
    shipment = db.relationship("Shipment", uselist=False, cascade="all, delete-orphan")
    invoice = db.relationship("Invoice", uselist=False, cascade="all, delete-orphan")
    payments = db.relationship("Payment", order_by="Payment.id", back_populates="order")
    documents = db.relationship("OrderDocument", order_by="OrderDocument.id", cascade="all, delete-orphan")

    @property
    def number(self):
        return f"PO-{self.id:05d}"

    @property
    def paid(self):
        return sum((p.amount for p in self.payments if p.status == SUCCEEDED), 0)

    @property
    def unclaimed(self):
        """What the customer can still report as paid."""
        return self.total - sum((p.amount for p in self.payments if p.status in (PENDING, SUCCEEDED)), 0)

    def close_if_settled(self, actor):
        if self.status == DELIVERED and self.invoice and self.paid >= self.total:
            self.change_status(CLOSED, actor)

    def to_dict(self):
        return {
            **super().to_dict(), "number": self.number, "customer": self.customer.legal_name,
            "supplier": self.supplier.legal_name, "payment_terms_label": PAYMENT_TERMS[self.payment_terms][0],
            "summary": ", ".join(item.description for item in self.items),
        }


class OrderItem(db.Model):
    __tablename__ = "order_items"
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False)
    listing_id = db.Column(db.Integer, db.ForeignKey("listings.id"))
    description = db.Column(db.String(330), nullable=False)
    quantity = db.Column(db.Numeric(14, 3), nullable=False)
    unit = db.Column(db.String(10), nullable=False)
    price = db.Column(db.Numeric(14, 2), nullable=False)
    gst_rate = db.Column(db.Numeric(5, 2), nullable=False)

    def to_dict(self):
        net, tax = line_amounts(self.quantity, self.price, self.gst_rate)
        return {
            "id": self.id, "description": self.description, "quantity": str(self.quantity), "unit": self.unit,
            "price": str(self.price), "gst_rate": f"{self.gst_rate.normalize():f}", "amount": str(net), "tax": str(tax),
        }


class Shipment(BaseModel, HasStatus):
    __tablename__ = "shipments"
    ENTITY = "shipment"
    TRANSITIONS = {
        **{status: {*TRACKING_STATUSES, DELIVERED} for status in (DISPATCHED, *TRACKING_STATUSES)}, DELIVERED: set(),
    }
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, unique=True)
    status = db.Column(db.String(30), nullable=False, default=DISPATCHED)
    carrier = db.Column(db.String(120), nullable=False)
    vehicle_number = db.Column(db.String(20))
    tracking_number = db.Column(db.String(60))

    def to_dict(self):
        return {**super().to_dict(), "history": self.history()}


class Invoice(BaseModel):
    __tablename__ = "invoices"
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, unique=True)
    number = db.Column(db.String(40), nullable=False)
    issued_on = db.Column(db.Date, nullable=False)
    due_on = db.Column(db.Date, nullable=False)


class Payment(BaseModel, HasStatus):
    """Reported by the customer, then confirmed by staff against the bank statement."""

    __tablename__ = "payments"
    ENTITY = "payment"
    TRANSITIONS = {PENDING: {SUCCEEDED, FAILED}, SUCCEEDED: {REFUNDED}, FAILED: set(), REFUNDED: set()}
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=False, index=True)
    status = db.Column(db.String(20), nullable=False, default=PENDING, index=True)
    amount = db.Column(db.Numeric(16, 2), nullable=False)
    method = db.Column(db.String(20), nullable=False)
    reference = db.Column(db.String(60), nullable=False)
    paid_on = db.Column(db.Date, nullable=False)

    order = db.relationship("Order", back_populates="payments")

    def to_dict(self):
        return {**super().to_dict(), "method_label": PAYMENT_METHODS[self.method]}


class OrderDocument(db.Model):
    __tablename__ = "order_documents"
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    type = db.Column(db.String(40), nullable=False)
    file_name = db.Column(db.String(255), nullable=False)
    content_type = db.Column(db.String(100), nullable=False)
    size = db.Column(db.Integer, nullable=False)
    storage_key = db.Column(db.String(255), nullable=False, unique=True)  # never sent to the client
    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id, "type": self.type, "type_label": ORDER_DOCUMENTS[self.type],
            "file_name": self.file_name, "size": self.size, "created_at": self.created_at.isoformat(),
        }
