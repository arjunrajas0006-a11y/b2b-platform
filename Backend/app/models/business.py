from app.extensions import db
from app.models.base import BaseModel, utcnow

BUSINESS_KINDS = ("customer", "supplier")
BUSINESS_TYPES = ("Proprietorship", "Partnership", "LLP", "Private Limited", "Public Limited", "Other")
DOCUMENT_TYPES = {
    "pan_card": "PAN card",
    "gst_certificate": "GST certificate",
    "incorporation_certificate": "Incorporation certificate",
    "address_proof": "Address proof",
    "cancelled_cheque": "Cancelled cheque",
    "other": "Other document",
}

DRAFT, SUBMITTED, UNDER_REVIEW = "DRAFT", "SUBMITTED", "UNDER_REVIEW"
NEEDS_INFORMATION, APPROVED, REJECTED = "NEEDS_INFORMATION", "APPROVED", "REJECTED"

# The only allowed status changes. APPROVED and REJECTED are final.
TRANSITIONS = {
    DRAFT: {SUBMITTED},
    SUBMITTED: {UNDER_REVIEW},
    UNDER_REVIEW: {APPROVED, REJECTED, NEEDS_INFORMATION},
    NEEDS_INFORMATION: {SUBMITTED},
    APPROVED: set(),
    REJECTED: set(),
}
EDITABLE_STATUSES = {DRAFT, NEEDS_INFORMATION}


class Business(BaseModel):
    __tablename__ = "businesses"
    kind = db.Column(db.String(20), nullable=False, index=True)
    status = db.Column(db.String(30), nullable=False, default=DRAFT, index=True)
    legal_name = db.Column(db.String(200), nullable=False)
    trade_name = db.Column(db.String(200))
    business_type = db.Column(db.String(40), nullable=False)
    pan = db.Column(db.String(10), nullable=False)
    # Not unique: anyone can type another company's GSTIN. Reviewers are shown the clash instead.
    gstin = db.Column(db.String(15), index=True)
    registration_number = db.Column(db.String(40))
    contact_email = db.Column(db.String(255), nullable=False)
    contact_mobile = db.Column(db.String(20), nullable=False)
    address_line1 = db.Column(db.String(200), nullable=False)
    address_line2 = db.Column(db.String(200))
    city = db.Column(db.String(100), nullable=False)
    state = db.Column(db.String(100), nullable=False)
    pincode = db.Column(db.String(6), nullable=False)
    submitted_at = db.Column(db.DateTime(timezone=True))

    members = db.relationship("BusinessMember", cascade="all, delete-orphan")
    documents = db.relationship("BusinessDocument", order_by="BusinessDocument.id", cascade="all, delete-orphan")
    events = db.relationship("VerificationEvent", order_by="VerificationEvent.id", cascade="all, delete-orphan")

    @property
    def is_editable(self):
        return self.status in EDITABLE_STATUSES

    @property
    def missing_documents(self):
        required = ["pan_card"] + (["gst_certificate"] if self.gstin else [])
        uploaded = {document.type for document in self.documents}
        return [name for name in required if name not in uploaded]

    def change_status(self, new_status, actor, note=None):
        """Move to a new status and record who did it. Raises ValueError if the change is not allowed."""
        if new_status not in TRANSITIONS[self.status]:
            raise ValueError(
                f"A business that is {self.status.replace('_', ' ').lower()} cannot be moved to "
                f"{new_status.replace('_', ' ').lower()}."
            )
        self.events.append(
            VerificationEvent(from_status=self.status, to_status=new_status, actor_id=actor.id, note=note)
        )
        self.status = new_status

    def to_dict(self, detail=False):
        data = super().to_dict()
        if detail:
            data["is_editable"] = self.is_editable
            data["missing_documents"] = self.missing_documents
            data["documents"] = [document.to_dict() for document in self.documents]
            data["events"] = [event.to_dict() for event in self.events]
        return data


class BusinessMember(db.Model):
    """Which users act for which business. All customer and supplier access goes through this table."""

    __tablename__ = "business_members"
    business_id = db.Column(db.Integer, db.ForeignKey("businesses.id", ondelete="CASCADE"), primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True)
    is_owner = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    user = db.relationship("User")


class BusinessDocument(db.Model):
    __tablename__ = "business_documents"
    id = db.Column(db.Integer, primary_key=True)
    business_id = db.Column(
        db.Integer, db.ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    type = db.Column(db.String(40), nullable=False)
    file_name = db.Column(db.String(255), nullable=False)
    content_type = db.Column(db.String(100), nullable=False)
    size = db.Column(db.Integer, nullable=False)
    storage_key = db.Column(db.String(255), nullable=False, unique=True)  # never sent to the client
    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "type": self.type,
            "type_label": DOCUMENT_TYPES[self.type],
            "file_name": self.file_name,
            "size": self.size,
            "created_at": self.created_at.isoformat(),
        }


class VerificationEvent(db.Model):
    __tablename__ = "verification_events"
    id = db.Column(db.Integer, primary_key=True)
    business_id = db.Column(
        db.Integer, db.ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    from_status = db.Column(db.String(30), nullable=False)
    to_status = db.Column(db.String(30), nullable=False)
    note = db.Column(db.Text)  # shown to the business
    actor_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    actor = db.relationship("User")

    def to_dict(self, with_actor=False):
        data = {
            "id": self.id,
            "from_status": self.from_status,
            "to_status": self.to_status,
            "note": self.note,
            "created_at": self.created_at.isoformat(),
        }
        if with_actor:  # staff only; reviewers are not named to the business
            data["actor_name"] = self.actor.name if self.actor else None
        return data
