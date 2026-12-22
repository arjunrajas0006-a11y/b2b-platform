from app.extensions import db
from app.models.base import TimestampMixin

SUPER_ADMIN, ADMIN, OPERATIONS = "super_admin", "admin", "operations"
CUSTOMER, SUPPLIER = "customer", "supplier"

# Accounts with these roles can only be created or changed with "admins.manage".
PRIVILEGED_ROLES = {SUPER_ADMIN, ADMIN}

PERMISSIONS = {
    "dashboard.view": "View the admin dashboard",
    "users.view": "View user accounts",
    "users.manage": "Create, edit and deactivate users",
    "admins.manage": "Manage admin and super admin accounts",
    "roles.manage": "Change what each role may do",
    "businesses.view_all": "View every business and its documents",
    "businesses.own": "Create and manage their own business profiles",
    "verifications.review": "Review and decide business verifications",
    "audit.view": "View the audit log",
    "catalogue.manage": "Add and edit catalogue products",
    "trade.view_all": "View every quote request and order",
    "trade.manage": "Invite suppliers, cancel orders and confirm deliveries",
    "payments.confirm": "Confirm, reject and refund payments",
    "trade.buy": "Request quotations and place orders for their own business",
    "trade.sell": "List products, quote and fulfil orders for their own business",
}

OWNER_PERMISSIONS = {"businesses.own", "trade.buy", "trade.sell"}

DEFAULT_ROLES = {
    # Staff administer businesses but never own one.
    SUPER_ADMIN: ("Full platform access", [code for code in PERMISSIONS if code not in OWNER_PERMISSIONS]),
    ADMIN: ("Verifies businesses and manages daily operations", [
        "dashboard.view", "users.view", "users.manage", "businesses.view_all", "verifications.review", "audit.view",
        "catalogue.manage", "trade.view_all", "trade.manage", "payments.confirm",
    ]),
    OPERATIONS: ("Monitors procurement, orders and shipments", [
        "dashboard.view", "businesses.view_all", "trade.view_all", "trade.manage",
    ]),
    CUSTOMER: ("Business customer that buys on the platform", ["businesses.own", "trade.buy"]),
    SUPPLIER: ("Supplier that sells on the platform", ["businesses.own", "trade.sell"]),
}


class Role(db.Model, TimestampMixin):
    __tablename__ = "roles"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    description = db.Column(db.String(255))
    grants = db.relationship("RolePermission", cascade="all, delete-orphan", lazy="selectin")

    @property
    def permission_codes(self):
        return {grant.permission for grant in self.grants}

    def set_permissions(self, codes):
        wanted = set(codes)
        self.grants = [g for g in self.grants if g.permission in wanted] + [
            RolePermission(permission=code) for code in sorted(wanted - self.permission_codes)
        ]

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "permissions": sorted(self.permission_codes),
        }


class RolePermission(db.Model):
    __tablename__ = "role_permissions"
    role_id = db.Column(db.Integer, db.ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True)
    permission = db.Column(db.String(80), primary_key=True)


class UserRole(db.Model, TimestampMixin):
    __tablename__ = "user_roles"
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    role_id = db.Column(db.Integer, db.ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True, index=True)


def seed_roles():
    """Add missing roles with their default permissions. Existing roles are left as configured."""
    for name, (description, permissions) in DEFAULT_ROLES.items():
        role = Role.query.filter_by(name=name).first()
        if role is None:
            role = Role(name=name, description=description)
            role.set_permissions(permissions)
            db.session.add(role)
        elif name == SUPER_ADMIN:
            role.set_permissions(permissions)  # also picks up permissions added later
    db.session.commit()
