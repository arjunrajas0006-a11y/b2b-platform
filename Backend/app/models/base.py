from datetime import date, datetime, time, timezone
from decimal import Decimal

from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class BaseModel(db.Model, TimestampMixin):
    __abstract__ = True
    id = db.Column(db.Integer, primary_key=True)

    def to_dict(self):
        result = {}
        for column in self.__table__.columns:
            value = getattr(self, column.name)
            if isinstance(value, (datetime, date, time)):
                value = value.isoformat()
            elif isinstance(value, Decimal):
                value = str(value)  # exact; money must not go through float
            result[column.name] = value
        return result


class HasImage:
    """One photo on Cloudinary. Change it only through `app/utils/cloudinary_utils.py`."""

    image_url = db.Column(db.String(500))
    image_public_id = db.Column(db.String(255))  # never sent to the client

    def to_dict(self):
        result = super().to_dict()
        del result["image_public_id"]
        return result
