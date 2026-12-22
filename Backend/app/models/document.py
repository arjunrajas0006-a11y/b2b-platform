from app.extensions import db
from app.models.base import utcnow


class StoredFile(db.Model):
    """The content of a private document. Read it only through `app/utils/uploads.py`."""

    __tablename__ = "stored_files"
    key = db.Column(db.String(255), primary_key=True)
    content = db.Column(db.LargeBinary, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
