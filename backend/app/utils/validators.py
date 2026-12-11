"""Input validation helpers including password rules, BMI, and CSV formula sanitization."""

from decimal import Decimal, ROUND_HALF_UP
import re


PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128
_SPECIAL_OR_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def validate_password_strength(password: str) -> str:
    """Validate minimum password complexity rules."""
    if len(password) < PASSWORD_MIN_LENGTH or len(password) > PASSWORD_MAX_LENGTH:
        raise ValueError(f"Password must be between {PASSWORD_MIN_LENGTH} and {PASSWORD_MAX_LENGTH} characters.")
    if not re.search(r"[A-Z]", password):
        raise ValueError("Password must include at least one uppercase letter.")
    if not re.search(r"[a-z]", password):
        raise ValueError("Password must include at least one lowercase letter.")
    if not re.search(r"\d", password):
        raise ValueError("Password must include at least one digit.")
    return password


def compute_bmi(height_cm: Decimal | float, weight_kg: Decimal | float) -> Decimal:
    """Calculate BMI = weight(kg) / (height(m)^2) rounded to 2 decimal places."""
    h_m = Decimal(str(height_cm)) / Decimal("100")
    w = Decimal(str(weight_kg))
    bmi_raw = w / (h_m * h_m)
    return bmi_raw.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def sanitize_csv_cell(value: object) -> str:
    """Neutralize spreadsheet formula injection payloads in exported CSV cells."""
    text = "" if value is None else str(value)
    if text and text[0] in _SPECIAL_OR_FORMULA_PREFIXES:
        return f"'{text}"
    return text
