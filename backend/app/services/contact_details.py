"""Cleans phones, emails, TIN and BIN into one stored format, so messages match the right client."""

import re

_BANGLA_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
_EMAIL = re.compile(r"[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s.,;<>]+")


def _compact(raw: str) -> str:
    return re.sub(r"[\s\-().]", "", raw.translate(_BANGLA_DIGITS))


def normalize_phone(raw: str) -> str:
    """'01711-000000', '৮৮০১৭১১০০০০০০' and '+880 1711 000000' all become '+8801711000000'."""
    s = _compact(raw)
    if s.startswith("00"):
        s = "+" + s[2:]
    elif s.startswith("880"):
        s = "+" + s
    elif s.startswith("0"):
        s = "+880" + s[1:]
    if s.startswith("+8801"):
        valid = re.fullmatch(r"\+8801[3-9][0-9]{8}", s)
    else:
        valid = re.fullmatch(r"\+[1-9][0-9]{7,14}", s)
    if not valid:
        raise ValueError("invalid_phone")
    return s


def normalize_email(raw: str) -> str:
    s = raw.strip().lower()
    if len(s) > 254 or not _EMAIL.fullmatch(s):
        raise ValueError("invalid_email")
    return s


def normalize_tin(raw: str) -> str:
    s = _compact(raw)
    if not re.fullmatch(r"[0-9]{12}", s):
        raise ValueError("invalid_tin")
    return s


def normalize_bin(raw: str) -> str:
    s = _compact(raw)
    if not re.fullmatch(r"[0-9]{13}", s):
        raise ValueError("invalid_bin")
    return s
