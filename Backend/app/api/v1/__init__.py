from flask import Blueprint

from app.api.v1.auth.auth import bp as auth_bp
from app.api.v1.business.business import bp as business_bp
from app.api.v1.catalogue.catalogue import bp as catalogue_bp
from app.api.v1.catalogue.listings import bp as listings_bp
from app.api.v1.dashboard.dashboard import bp as dashboard_bp
from app.api.v1.dashboard import portal  # noqa: F401 (adds its routes to dashboard_bp)
from app.api.v1.manage import bp as manage_bp
from app.api.v1.notifications.notifications import bp as notifications_bp
from app.api.v1.trade.orders import bp as orders_bp
from app.api.v1.trade.payments import bp as payments_bp
from app.api.v1.trade.rfqs import bp as rfqs_bp
from app.api.v1.user.user import bp as user_bp

v1_bp = Blueprint("v1", __name__)
v1_bp.register_blueprint(auth_bp, url_prefix="/auth")
v1_bp.register_blueprint(user_bp, url_prefix="/user")
v1_bp.register_blueprint(business_bp, url_prefix="/businesses")
v1_bp.register_blueprint(dashboard_bp, url_prefix="/dashboard")
v1_bp.register_blueprint(manage_bp, url_prefix="/manage")
v1_bp.register_blueprint(catalogue_bp, url_prefix="/catalogue")
v1_bp.register_blueprint(listings_bp, url_prefix="/listings")
v1_bp.register_blueprint(rfqs_bp, url_prefix="/rfqs")
v1_bp.register_blueprint(orders_bp, url_prefix="/orders")
v1_bp.register_blueprint(payments_bp, url_prefix="/payments")
v1_bp.register_blueprint(notifications_bp, url_prefix="/notifications")
