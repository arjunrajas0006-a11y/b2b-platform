from flask import Blueprint
from sqlalchemy import or_

from app.models.audit import AuditLog
from app.models.user import User
from app.utils.decorators import permission_required
from app.utils.pagination import paginate_query, search_term
from app.utils.responses import success

bp = Blueprint("audit_logs", __name__, url_prefix="/audit-logs")


@bp.get("")
@permission_required("audit.view")
def list_audit_logs():
    query = AuditLog.query
    if term := search_term():
        query = query.outerjoin(AuditLog.actor).filter(or_(
            AuditLog.action.ilike(f"%{term}%", escape="\\"), User.email.ilike(f"%{term}%", escape="\\")
        ))
    items, meta = paginate_query(query.order_by(AuditLog.id.desc()))
    return success([item.to_dict() for item in items], meta=meta)
