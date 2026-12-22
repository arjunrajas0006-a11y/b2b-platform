"""Business profiles as seen by their own customers and suppliers."""
from flask import Blueprint, g, request

from app.extensions import db
from app.models.base import utcnow
from app.models.business import DOCUMENT_TYPES, DRAFT, SUBMITTED, Business, BusinessDocument, BusinessMember
from app.models.catalogue import Listing
from app.models.rfq import Rfq
from app.utils import audit
from app.utils.decorators import permission_required
from app.utils.notify import commit, notify_staff
from app.utils.responses import failure, success
from app.utils.uploads import delete_document, save_document, send_document
from app.utils.validators import clean_business, json_body, valid_kind

bp = Blueprint("business", __name__)

MAX_BUSINESSES = 20
MAX_DOCUMENTS = 20


def _my_businesses():
    return Business.query.join(BusinessMember).filter(BusinessMember.user_id == g.current_user.id)


def _get_mine(business_id, lock=False):
    """Load a business only if the user is a member. Others get 404, which does not confirm it exists."""
    query = _my_businesses().filter(Business.id == business_id)
    if lock:
        query = query.with_for_update(of=Business)
    return query.first_or_404()


def _locked_response():
    return failure("This business is being reviewed or already decided, so it can no longer be changed.", 409)


@bp.get("")
@permission_required("businesses.own")
def list_businesses():
    items = _my_businesses().order_by(Business.id.desc()).all()
    return success([item.to_dict(detail=True) for item in items])


@bp.post("")
@permission_required("businesses.own")
def create_business():
    data = json_body()
    kind = data.get("kind")
    if not valid_kind(kind) or kind not in g.current_user.role_names:
        return failure("Your account cannot create this kind of business", 403)
    if _my_businesses().count() >= MAX_BUSINESSES:
        return failure(f"You can manage up to {MAX_BUSINESSES} businesses", 409)
    values, errors = clean_business(data)
    if errors:
        return failure("Please correct the highlighted fields", 400, errors)
    business = Business(kind=kind, **values)
    business.members.append(BusinessMember(user_id=g.current_user.id, is_owner=True))
    db.session.add(business)
    db.session.flush()
    audit.record("business.created", "business", business.id, kind=kind)
    db.session.commit()
    return success(business.to_dict(detail=True), "Business profile saved", 201)


@bp.get("/<int:business_id>")
@permission_required("businesses.own")
def get_business(business_id):
    return success(_get_mine(business_id).to_dict(detail=True))


@bp.put("/<int:business_id>")
@permission_required("businesses.own")
def update_business(business_id):
    business = _get_mine(business_id, lock=True)
    if not business.is_editable:
        return _locked_response()
    values, errors = clean_business(json_body())
    if errors:
        return failure("Please correct the highlighted fields", 400, errors)
    changed = [field for field, value in values.items() if getattr(business, field) != value]
    for field in changed:
        setattr(business, field, values[field])
    if changed:
        audit.record("business.updated", "business", business.id, fields=changed)
    db.session.commit()
    return success(business.to_dict(detail=True), "Business profile saved")


@bp.delete("/<int:business_id>")
@permission_required("businesses.own")
def delete_business(business_id):
    business = _get_mine(business_id, lock=True)
    if business.status != DRAFT:
        return failure("Only a business that was never submitted can be deleted.", 409)
    if any(model.query.filter_by(business_id=business.id).first() for model in (Listing, Rfq)):
        return failure("Delete its products or draft requests first.", 409)
    for document in business.documents:
        delete_document(document.storage_key)
    audit.record("business.deleted", "business", business.id, name=business.legal_name)
    db.session.delete(business)
    db.session.commit()
    return success({"id": business_id}, "Business deleted")


@bp.post("/<int:business_id>/submit")
@permission_required("businesses.own")
def submit_business(business_id):
    business = _get_mine(business_id, lock=True)
    if not business.is_editable:
        return _locked_response()
    if business.missing_documents:
        names = ", ".join(DOCUMENT_TYPES[name] for name in business.missing_documents)
        return failure(f"Upload these documents first: {names}", 400)
    business.change_status(SUBMITTED, g.current_user)
    business.submitted_at = utcnow()
    audit.record("business.submitted", "business", business.id)
    notify_staff("verifications.review", f"{business.legal_name} asks for verification", f"/manage/verifications/{business.id}")
    commit()
    return success(business.to_dict(detail=True), "Submitted for verification")


@bp.post("/<int:business_id>/documents")
@permission_required("businesses.own")
def upload_document(business_id):
    business = _get_mine(business_id, lock=True)
    if not business.is_editable:
        return _locked_response()
    if len(business.documents) >= MAX_DOCUMENTS:
        return failure(f"You can upload up to {MAX_DOCUMENTS} documents", 409)
    document_type = request.form.get("type")
    if document_type not in DOCUMENT_TYPES:
        return failure("Choose a document type", 400)
    try:
        stored = save_document(request.files.get("file"), f"business-{business.id}")
    except ValueError as exc:
        return failure(str(exc), 400)
    document = BusinessDocument(type=document_type, uploaded_by=g.current_user.id, **stored)
    business.documents.append(document)
    db.session.flush()
    audit.record("document.uploaded", "business", business.id, document_id=document.id, type=document_type)
    db.session.commit()
    return success(document.to_dict(), "Document uploaded", 201)


@bp.get("/<int:business_id>/documents/<int:document_id>/download")
@permission_required("businesses.own")
def download_document(business_id, document_id):
    business = _get_mine(business_id)
    return send_document(
        BusinessDocument.query.filter_by(id=document_id, business_id=business.id).first_or_404()
    )


@bp.delete("/<int:business_id>/documents/<int:document_id>")
@permission_required("businesses.own")
def remove_document(business_id, document_id):
    business = _get_mine(business_id, lock=True)
    if not business.is_editable:
        return _locked_response()
    document = BusinessDocument.query.filter_by(id=document_id, business_id=business.id).first_or_404()
    audit.record("document.deleted", "business", business.id, document_id=document.id, type=document.type)
    delete_document(document.storage_key)
    db.session.delete(document)
    db.session.commit()
    return success({"id": document_id}, "Document deleted")
