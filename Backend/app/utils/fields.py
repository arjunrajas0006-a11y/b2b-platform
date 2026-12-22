"""Read typed values from a JSON body. Problems are added to `errors` under the field name."""
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation

from app.utils.validators import clean_text

INDIA = timezone(timedelta(hours=5, minutes=30))


def today():
    return datetime.now(INDIA).date()


def as_id(value):
    """A database id from a number or text, or None."""
    text = str(value) if isinstance(value, (int, str)) else ""
    return int(text) if text.isdecimal() and len(text) < 10 else None


def read_text(data, field, errors, label, limit, required=True):
    value = clean_text(data.get(field))
    if required and not value:
        errors[field] = f"{label} is required"
    elif len(value) > limit:
        errors[field] = f"{label} must be at most {limit} characters"
    return value


def read_choice(data, field, errors, choices, label):
    value = data.get(field)
    if not isinstance(value, str) or value not in choices:
        errors[field] = f"Choose {label}"
        return None
    return value


def read_number(data, field, errors, label, places=2, minimum="0", above=False, maximum="999999999"):
    """`above` requires more than the minimum instead of at least."""
    raw = data.get(field)
    try:
        value = Decimal(str(raw).strip()) if isinstance(raw, (str, int, float)) and not isinstance(raw, bool) else None
    except InvalidOperation:
        value = None
    if value is None or not value.is_finite():
        errors[field] = f"{label} must be a number"
        return None
    low = Decimal(minimum)
    if value < low or (above and value == low) or value > Decimal(maximum):
        errors[field] = f"{label} must be {'more than' if above else 'at least'} {minimum} and at most {maximum}"
        return None
    if value != round(value, places):
        errors[field] = f"{label} can have at most {places} decimals"
        return None
    return round(value, places)


def read_date(data, field, errors, label, earliest=None, latest=None):
    try:
        value = date.fromisoformat(clean_text(data.get(field)))
    except ValueError:
        errors[field] = f"{label} is required"
        return None
    if earliest and value < earliest:
        errors[field] = f"{label} cannot be before {earliest:%d %b %Y}"
    elif latest and value > latest:
        errors[field] = f"{label} cannot be after {latest:%d %b %Y}"
    return value
