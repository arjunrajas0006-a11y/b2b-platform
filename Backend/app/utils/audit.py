from flask import g, has_request_context, request

from app.extensions import db
from app.models.audit import AuditLog


def record(action, entity_type, entity_id=None, actor=None, **details):
    """Add an audit entry to the current transaction, so it is saved only if the change itself is."""
    actor = actor or (g.get("current_user") if has_request_context() else None)
    db.session.add(AuditLog(
        actor_id=actor.id if actor else None,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
        ip_address=request.remote_addr if has_request_context() else None,
    ))
