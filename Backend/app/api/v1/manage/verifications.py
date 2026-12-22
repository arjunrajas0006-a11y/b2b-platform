from flask import Blueprint, current_app, g, request
from sqlalchemy import or_

from app.extensions import db
from app.models.business import (
    APPROVED,
    DRAFT,
    NEEDS_INFORMATION,
    REJECTED,
    UNDER_REVIEW,
    Business,
    BusinessDocument,
)
from app.utils import audit
from app.utils.decorators import permission_required
from app.utils.mailer import send_email
from app.utils.matching import match_supplier
from app.utils.notify import commit, notify_business
from app.utils.pagination import paginate_query, search_term
from app.utils.responses import failure, success
from app.utils.uploads import send_document
from app.utils.validators import clean_text, json_body

bp = Blueprint("verifications", __name__, url_prefix="/verifications")

DECISIONS = {
    APPROVED: "has been approved",
    REJECTED: "was not approved",
    NEEDS_INFORMATION: "needs more information",
}


def _staff_dict(business):
    data = business.to_dict(detail=True)
    data["events"] = [event.to_dict(with_actor=True) for event in business.events]
    data["contacts"] = [
        {"name": m.user.name, "email": m.user.email, "mobile": m.user.mobile, "is_owner": m.is_owner}
        for m in business.members
    ]
    data["same_gstin"] = [
        {"id": other.id, "legal_name": other.legal_name, "kind": other.kind, "status": other.status}
        for other in Business.query.filter(Business.gstin == business.gstin, Business.id != business.id)
    ] if business.gstin else []
    return data


@bp.get("")
@permission_required("businesses.view_all")
def list_businesses():
    query = Business.query
    if status := request.args.get("status"):
        query = query.filter(Business.status == status)
    else:
        query = query.filter(Business.status != DRAFT)  # not submitted yet, nothing to review
    if kind := request.args.get("kind"):
        query = query.filter(Business.kind == kind)
    if term := search_term():
        query = query.filter(or_(*(
            column.ilike(f"%{term}%", escape="\\")
            for column in (Business.legal_name, Business.trade_name, Business.gstin, Business.pan)
        )))
    # Oldest submission first, so nobody waits behind newer requests.
    items, meta = paginate_query(query.order_by(Business.submitted_at.asc().nulls_last(), Business.id))
    return success([item.to_dict() for item in items], meta=meta)


@bp.get("/<int:business_id>")
@permission_required("businesses.view_all")
def get_business(business_id):
    return success(_staff_dict(db.get_or_404(Business, business_id)))


@bp.post("/<int:business_id>/start")
@permission_required("verifications.review")
def start_review(business_id):
    return _move(business_id, UNDER_REVIEW)


@bp.post("/<int:business_id>/decision")
@permission_required("verifications.review")
def decide(business_id):
    data = json_body()
    decision = data.get("decision")
    if not isinstance(decision, str) or decision not in DECISIONS:
        return failure("Choose approve, reject or request information", 400)
    note = clean_text(data.get("note"))
    if len(note) > 2000:
        return failure("The note must be at most 2000 characters", 400, {"note": "At most 2000 characters"})
    if decision != APPROVED and not note:
        message = "Explain the reason, so the business knows what to do"
        return failure(message, 400, {"note": message})
    return _move(business_id, decision, note or None)


def _move(business_id, new_status, note=None):
    business = Business.query.filter_by(id=business_id).with_for_update().first_or_404()
    if any(member.user_id == g.current_user.id for member in business.members):
        return failure("You cannot review your own business", 403)
    try:
        business.change_status(new_status, g.current_user, note)
    except ValueError as exc:
        return failure(str(exc), 409)
    audit.record(f"business.{new_status.lower()}", "business", business.id, note=note)
    if new_status in DECISIONS:  # _notify sends the email, which also has the reviewer's note
        notify_business(business, f"{business.legal_name} {DECISIONS[new_status]}", f"/businesses/{business.id}", email=False)
    if new_status == APPROVED:
        match_supplier(business)
    commit()
    if new_status in DECISIONS:
        _notify(business, new_status, note)
    return success(_staff_dict(business), "Verification updated")


def _notify(business, status, note):
    app_name = current_app.config["APP_NAME"]
    subject = f"{business.legal_name} {DECISIONS[status]}"
    reason = f"\n\nNote from the reviewer:\n{note}" if note else ""
    for member in business.members:
        send_email(
            member.user.email, subject,
            f"Hello {member.user.name},\n\n{subject} on {app_name}.{reason}\n\n"
            f"Log in to see the details: {current_app.config['FRONTEND_ORIGINS'][0]}/login\n\n{app_name}",
        )


@bp.get("/<int:business_id>/documents/<int:document_id>/download")
@permission_required("businesses.view_all")
def download_document(business_id, document_id):
    document = BusinessDocument.query.filter_by(id=document_id, business_id=business_id).first_or_404()
    audit.record("document.viewed_by_staff", "business", business_id, document_id=document.id, type=document.type)
    db.session.commit()
    return send_document(document)
