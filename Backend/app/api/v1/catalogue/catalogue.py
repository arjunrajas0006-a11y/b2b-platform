"""The public catalogue, and its administration."""
from flask import Blueprint, request
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models.business import APPROVED, Business
from app.models.catalogue import CATEGORIES, UNITS, Listing, Product
from app.models.rfq import RfqItem
from app.utils import audit
from app.utils.cloudinary_utils import delete_image, remove_record_image, save_record_image
from app.utils.decorators import permission_required
from app.utils.errors import RuleError, invalid
from app.utils.fields import read_choice, read_text
from app.utils.pagination import paginate_query, search_term
from app.utils.responses import success
from app.utils.validators import json_body

bp = Blueprint("catalogue", __name__)


def _filtered():
    query = Product.query
    if term := search_term():
        query = query.filter(or_(*(
            column.ilike(f"%{term}%", escape="\\") for column in (Product.name, Product.group_name)
        )))
    if category := request.args.get("category"):
        query = query.filter(Product.category == category)
    if group := request.args.get("group"):
        query = query.filter(Product.group_name == group)
    return query.order_by(Product.category, Product.group_name, Product.id)


@bp.get("/products")
def list_products():
    """Public. The price is the lowest one listed now: an indication, not an offer. Suppliers are not named."""
    products = _filtered().filter(Product.is_active).all()
    offers = {row[0]: row[1:] for row in db.session.query(
        Listing.product_id, func.min(Listing.price), func.count(func.distinct(Listing.business_id))
    ).join(Business).filter(Listing.is_active, Business.status == APPROVED).group_by(Listing.product_id)}
    return success([{
        "id": p.id, "category": p.category, "group_name": p.group_name, "name": p.name, "label": p.label,
        "unit": p.unit, "specification": p.specification, "image_url": p.image_url,
        "from_price": str(offers[p.id][0]) if p.id in offers else None,
        "supplier_count": offers[p.id][1] if p.id in offers else 0,
    } for p in products])


@bp.get("/manage/products")
@permission_required("catalogue.manage")
def list_all_products():
    items, meta = paginate_query(_filtered())
    return success([item.to_dict() for item in items], meta=meta)


@bp.post("/manage/products")
@permission_required("catalogue.manage")
def create_product():
    return _save(Product(), "product.created", 201)


@bp.put("/manage/products/<int:product_id>")
@permission_required("catalogue.manage")
def update_product(product_id):
    return _save(db.get_or_404(Product, product_id), "product.updated", 200)


@bp.put("/manage/products/<int:product_id>/image")
@permission_required("catalogue.manage")
def set_product_image(product_id):
    product = db.get_or_404(Product, product_id)
    save_record_image(product, "products")
    return success(product.to_dict(), "Photo saved")


@bp.delete("/manage/products/<int:product_id>/image")
@permission_required("catalogue.manage")
def delete_product_image(product_id):
    product = db.get_or_404(Product, product_id)
    remove_record_image(product)
    return success(product.to_dict(), "Photo removed")


@bp.delete("/manage/products/<int:product_id>")
@permission_required("catalogue.manage")
def delete_product(product_id):
    product = db.get_or_404(Product, product_id)
    if any(model.query.filter_by(product_id=product.id).first() for model in (Listing, RfqItem)):
        raise RuleError("This product is used in listings or requests. Edit it and make it unavailable instead.")
    photo = product.image_public_id
    audit.record("product.deleted", "product", product.id, name=product.label)
    db.session.delete(product)
    db.session.commit()
    delete_image(photo)
    return success({"id": product_id}, "Product deleted")


def _save(product, action, status):
    data, errors = json_body(), {}
    values = {
        "category": read_choice(data, "category", errors, CATEGORIES, "a category"),
        "group_name": read_text(data, "group_name", errors, "Group", 80),
        "name": read_text(data, "name", errors, "Name", 120),
        "unit": read_choice(data, "unit", errors, UNITS, "a unit"),
        "specification": read_text(data, "specification", errors, "Specification", 2000, required=False) or None,
    }
    invalid(errors)
    if product.id and values["unit"] != product.unit and Listing.query.filter_by(product_id=product.id).first():
        raise RuleError("The unit cannot change, because suppliers already priced this product.")
    for field, value in values.items():
        setattr(product, field, value)
    product.is_active = data.get("is_active") is not False
    db.session.add(product)
    try:
        db.session.flush()
    except IntegrityError:
        raise RuleError("This product already exists in that group.") from None
    audit.record(action, "product", product.id, name=product.label)
    db.session.commit()
    return success(product.to_dict(), "Product saved", status)
