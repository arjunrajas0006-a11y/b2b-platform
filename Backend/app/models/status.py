from app.extensions import db
from app.models.base import utcnow
from app.utils.errors import RuleError


class StatusEvent(db.Model):
    """Every status change of quote requests, quotations, orders, shipments and payments."""

    __tablename__ = "status_events"
    __table_args__ = (db.Index("ix_status_events_entity", "entity_type", "entity_id"),)
    id = db.Column(db.Integer, primary_key=True)
    entity_type = db.Column(db.String(30), nullable=False)
    entity_id = db.Column(db.Integer, nullable=False)
    from_status = db.Column(db.String(30))
    to_status = db.Column(db.String(30), nullable=False)
    note = db.Column(db.Text)
    actor_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {"id": self.id, "to_status": self.to_status, "note": self.note, "created_at": self.created_at.isoformat()}


class HasStatus:
    """Adds checked, recorded status changes to a model. Set ENTITY and TRANSITIONS; the last ones map to set()."""

    ENTITY = ""
    TRANSITIONS = {}

    def change_status(self, new_status, actor=None, note=None):
        old = self.status
        if new_status not in self.TRANSITIONS[old]:
            raise RuleError(f"This is {_words(old)}, so it cannot be changed to {_words(new_status)}.")
        self.status = new_status
        self._record(old, new_status, actor, note)

    def record_start(self, actor):
        db.session.flush()  # the event needs the new id
        self._record(None, self.status, actor, None)

    def _record(self, old, new, actor, note):
        db.session.add(StatusEvent(
            entity_type=self.ENTITY, entity_id=self.id, from_status=old, to_status=new, note=note,
            actor_id=actor.id if actor else None,
        ))

    def history(self):
        rows = StatusEvent.query.filter_by(entity_type=self.ENTITY, entity_id=self.id).order_by(StatusEvent.id)
        return [row.to_dict() for row in rows]


def _words(status):
    return status.replace("_", " ").lower()
