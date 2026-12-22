from app.extensions import db
from app.models.base import BaseModel, utcnow

UNITS = ("MT", "KG", "Litre", "Piece", "Pair", "Metre")
# The slugs match the public site (Frontend/src/config/materials.js).
CATEGORIES = {
    "metals": "Metals", "chemicals": "Chemicals", "apparel": "Apparel", "processed-food": "Processed food",
}


class HasImage:
    """One photo on Cloudinary. Change it only through `app/utils/cloudinary_utils.py`."""

    image_url = db.Column(db.String(500))
    image_public_id = db.Column(db.String(255))  # never sent to the client

    def to_dict(self):
        result = super().to_dict()
        del result["image_public_id"]
        return result


class Product(HasImage, BaseModel):
    """Something that can be requested. Suppliers offer it through a Listing."""

    __tablename__ = "products"
    __table_args__ = (db.UniqueConstraint("category", "group_name", "name", name="uq_products_name"),)
    category = db.Column(db.String(40), nullable=False, index=True)
    group_name = db.Column(db.String(80), nullable=False)
    name = db.Column(db.String(120), nullable=False)
    unit = db.Column(db.String(10), nullable=False)
    specification = db.Column(db.Text)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    @property
    def label(self):
        return f"{self.group_name}: {self.name}"

    def to_dict(self):
        return {**super().to_dict(), "label": self.label, "category_name": CATEGORIES[self.category]}


class Listing(HasImage, BaseModel):
    """What one supplier sells: price, stock and terms for a product."""

    __tablename__ = "listings"
    __table_args__ = (
        db.UniqueConstraint("business_id", "product_id", "grade", name="uq_listings_offer"),
        db.CheckConstraint("stock >= 0", name="stock_not_negative"),
    )
    business_id = db.Column(db.Integer, db.ForeignKey("businesses.id"), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    grade = db.Column(db.String(120), nullable=False, default="")
    price = db.Column(db.Numeric(14, 2), nullable=False)
    min_quantity = db.Column(db.Numeric(14, 3), nullable=False)
    stock = db.Column(db.Numeric(14, 3), nullable=False)
    location = db.Column(db.String(100), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    business = db.relationship("Business")
    product = db.relationship("Product")

    def move_stock(self, change, reason, actor):
        """Change the stock and keep a record. The row must be locked by the caller."""
        self.stock += change
        db.session.add(StockMovement(
            listing_id=self.id, change=change, balance=self.stock, reason=reason, actor_id=actor.id,
        ))

    def to_dict(self):
        return {
            **super().to_dict(), "product": self.product.label, "unit": self.product.unit,
            "business": self.business.legal_name,
        }


class StockMovement(db.Model):
    __tablename__ = "stock_movements"
    id = db.Column(db.Integer, primary_key=True)
    listing_id = db.Column(db.Integer, db.ForeignKey("listings.id"), nullable=False, index=True)
    change = db.Column(db.Numeric(14, 3), nullable=False)
    balance = db.Column(db.Numeric(14, 3), nullable=False)
    reason = db.Column(db.String(120), nullable=False)
    actor_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id, "change": str(self.change), "balance": str(self.balance), "reason": self.reason,
            "created_at": self.created_at.isoformat(),
        }
