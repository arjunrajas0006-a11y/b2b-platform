"""What a supplier sells, with its stock."""
from flask import Blueprint, g
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models.catalogue import Listing, Product, StockMovement
from app.models.rfq import QuotationItem
from app.utils import audit
from app.utils.cloudinary_utils import delete_image, remove_record_image, save_record_image
from app.utils.decorators import permission_required
from app.utils.errors import RuleError, invalid
from app.utils.fields import as_id, read_number, read_text
from app.utils.matching import match_supplier
from app.utils.notify import commit
from app.utils.pagination import paginate_query, search_term
from app.utils.responses import success
from app.utils.trade import my_ids, own_business
from app.utils.validators import json_body

bp = Blueprint("listings", __name__)


def _mine():
    return Listing.query.filter(Listing.business_id.in_(my_ids("supplier")))


@bp.get("")
@permission_required("trade.sell")
def list_listings():
    query = _mine().join(Listing.product)
    if term := search_term():
        query = query.filter(Product.name.ilike(f"%{term}%", escape="\\") | Product.group_name.ilike(f"%{term}%", escape="\\"))
    items, meta = paginate_query(query.order_by(Listing.id.desc()))
    return success([item.to_dict() for item in items], meta=meta)


@bp.post("")
@permission_required("trade.sell")
def create_listing():
    data = json_body()
    business = own_business(data.get("business_id"), "supplier")
    product = Product.query.filter_by(id=as_id(data.get("product_id")), is_active=True).first()
    invalid({} if product else {"product_id": "Choose a product"})
    listing = Listing(business=business, product=product, stock=0)
    return _save(listing, data, "listing.created", 201)


@bp.put("/<int:listing_id>")
@permission_required("trade.sell")
def update_listing(listing_id):
    listing = _mine().filter_by(id=listing_id).with_for_update().first_or_404()
    return _save(listing, json_body(), "listing.updated", 200)


@bp.put("/<int:listing_id>/image")
@permission_required("trade.sell")
def set_listing_image(listing_id):
    listing = _mine().filter_by(id=listing_id).first_or_404()
    save_record_image(listing, "listings")
    return success(listing.to_dict(), "Photo saved")


@bp.delete("/<int:listing_id>/image")
@permission_required("trade.sell")
def delete_listing_image(listing_id):
    listing = _mine().filter_by(id=listing_id).first_or_404()
    remove_record_image(listing)
    return success(listing.to_dict(), "Photo removed")


@bp.delete("/<int:listing_id>")
@permission_required("trade.sell")
def delete_listing(listing_id):
    listing = _mine().filter_by(id=listing_id).with_for_update().first_or_404()
    if QuotationItem.query.filter_by(listing_id=listing.id).first():
        raise RuleError("A quotation uses this product, so it cannot be deleted. Edit it and turn off enquiries instead.")
    photo = listing.image_public_id
    StockMovement.query.filter_by(listing_id=listing.id).delete()
    audit.record("listing.deleted", "listing", listing.id, product=listing.product.label)
    db.session.delete(listing)
    db.session.commit()
    delete_image(photo)
    return success({"id": listing_id}, "Product removed")


def _save(listing, data, action, status):
    errors = {}
    grade = read_text(data, "grade", errors, "Grade", 120, required=False)
    price = read_number(data, "price", errors, "Price", above=True)
    min_quantity = read_number(data, "min_quantity", errors, "Minimum order", places=3, above=True)
    stock = read_number(data, "stock", errors, "Stock", places=3)
    location = read_text(data, "location", errors, "Stock location", 100)
    invalid(errors)
    old_price = listing.price
    listing.grade, listing.price, listing.min_quantity, listing.location = grade, price, min_quantity, location
    listing.is_active = data.get("is_active") is not False
    db.session.add(listing)
    try:
        db.session.flush()
    except IntegrityError:
        raise RuleError("You already list this product and grade. Edit that entry instead.") from None
    if stock != listing.stock:
        listing.move_stock(stock - listing.stock, "Updated by supplier", g.current_user)
    audit.record(action, "listing", listing.id, price=str(price), old_price=str(old_price) if old_price else None)
    match_supplier(listing.business)
    commit()
    return success(listing.to_dict(), "Listing saved", status)


@bp.get("/<int:listing_id>/movements")
@permission_required("trade.sell")
def movements(listing_id):
    listing = _mine().filter_by(id=listing_id).first_or_404()
    items, meta = paginate_query(StockMovement.query.filter_by(listing_id=listing.id).order_by(StockMovement.id.desc()))
    return success([item.to_dict() for item in items], meta=meta)
