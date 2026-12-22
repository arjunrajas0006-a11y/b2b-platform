import re

from email_validator import EmailNotValidError, validate_email
from flask import request

from app.models.business import BUSINESS_KINDS, BUSINESS_TYPES

MOBILE_RE = re.compile(r"\+?[0-9]{10,15}")
PAN_RE = re.compile(r"[A-Z]{5}[0-9]{4}[A-Z]")
GSTIN_RE = re.compile(r"[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}")
PINCODE_RE = re.compile(r"[1-9][0-9]{5}")
_BASE36 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def clean_text(value):
    return value.replace("\x00", "").strip() if isinstance(value, str) else ""


def clean_email(value):
    """Return the normalised address, or None when it is not valid."""
    try:
        return validate_email(clean_text(value), check_deliverability=False).normalized.lower()
    except EmailNotValidError:
        return None


def clean_mobile(value):
    """Return the number without spaces or dashes, or None when it is not valid."""
    mobile = re.sub(r"[\s-]", "", clean_text(value))
    return mobile if MOBILE_RE.fullmatch(mobile) else None


def password_error(password):
    if not isinstance(password, str) or len(password) < 10:
        return "Password must contain at least 10 characters"
    if len(password) > 128:
        return "Password must contain at most 128 characters"
    return None


def valid_gstin(gstin):
    """Check the format and the official check digit, which catches most typing mistakes."""
    if not GSTIN_RE.fullmatch(gstin):
        return False
    total = 0
    for index, char in enumerate(gstin[:14]):
        product = _BASE36.index(char) * (index % 2 + 1)
        total += product // 36 + product % 36
    return _BASE36[(36 - total % 36) % 36] == gstin[14]


def clean_person(data, errors):
    """Validate name and mobile, shared by registration, profile and user management."""
    name = clean_text(data.get("name"))
    if not 2 <= len(name) <= 150:
        errors["name"] = "Enter a name between 2 and 150 characters"
    mobile = None
    if clean_text(data.get("mobile")):
        mobile = clean_mobile(data.get("mobile"))
        if not mobile:
            errors["mobile"] = "Enter a valid mobile number"
    return name, mobile


def clean_business(data):
    """Return (values, errors) for a business profile."""
    values, errors = {}, {}

    def text(field, label, limit, required=True, upper=False):
        value = clean_text(data.get(field))
        value = value.upper() if upper else value
        if required and not value:
            errors[field] = f"{label} is required"
        elif len(value) > limit:
            errors[field] = f"{label} must be at most {limit} characters"
        values[field] = value or None
        return value

    text("legal_name", "Legal name", 200)
    text("trade_name", "Trade name", 200, required=False)
    text("address_line1", "Address", 200)
    text("address_line2", "Address line 2", 200, required=False)
    text("city", "City", 100)
    text("state", "State", 100)
    text("registration_number", "Registration number", 40, required=False, upper=True)

    if text("business_type", "Business type", 40) and values["business_type"] not in BUSINESS_TYPES:
        errors["business_type"] = "Choose a business type from the list"

    pan = text("pan", "PAN", 10, upper=True)
    if pan and not PAN_RE.fullmatch(pan):
        errors["pan"] = "Enter a valid PAN, for example ABCDE1234F"

    gstin = text("gstin", "GSTIN", 15, required=False, upper=True)
    if gstin:
        if not valid_gstin(gstin):
            errors["gstin"] = "This GSTIN is not valid. Check it against your GST certificate"
        elif "pan" not in errors and gstin[2:12] != pan:
            errors["gstin"] = "This GSTIN belongs to a different PAN"

    pincode = text("pincode", "PIN code", 6)
    if pincode and not PINCODE_RE.fullmatch(pincode):
        errors["pincode"] = "Enter a valid 6-digit PIN code"

    values["contact_email"] = clean_email(data.get("contact_email"))
    if not values["contact_email"]:
        errors["contact_email"] = "Enter a valid email address"
    values["contact_mobile"] = clean_mobile(data.get("contact_mobile"))
    if not values["contact_mobile"]:
        errors["contact_mobile"] = "Enter a valid mobile number"
    return values, errors


def valid_kind(value):
    return isinstance(value, str) and value in BUSINESS_KINDS
