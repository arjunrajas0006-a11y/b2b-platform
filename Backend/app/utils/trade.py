"""Who may see and do what in trading. Access always goes through business membership."""
from flask import g, request

from app.models.business import APPROVED, REJECTED, Business, BusinessMember
from app.utils.errors import RuleError
from app.utils.fields import as_id


def my_businesses(kind):
    return Business.query.join(BusinessMember).filter(
        BusinessMember.user_id == g.current_user.id, Business.kind == kind
    )


def my_ids(kind):
    return [business.id for business in my_businesses(kind)]


def own_business(business_id, kind):
    """The user's own business. It may prepare drafts and listings before it is verified."""
    business = my_businesses(kind).filter(Business.id == as_id(business_id)).first()
    if business is None:
        raise RuleError("Choose one of your businesses", 400, {"business_id": "Choose one of your businesses"})
    if business.status == REJECTED:
        raise RuleError(f"{business.legal_name} was not approved, so it cannot trade.", 403)
    return business


def require_approved(business):
    if business.status != APPROVED:
        raise RuleError(f"{business.legal_name} must be verified before it can send requests to suppliers.", 403)


def can(permission):
    return permission in g.current_user.permissions


def acting_business_id():
    """Which of the user's supplier companies is meant, when two of them received the same request."""
    return request.args.get("business_id", type=int)
