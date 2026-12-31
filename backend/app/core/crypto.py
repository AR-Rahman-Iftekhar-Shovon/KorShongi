"""Encryption for sensitive database fields (TIN, BIN): AES-256-GCM, key kept outside the database."""

import base64
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from sqlalchemy import String
from sqlalchemy.types import TypeDecorator

from app.core.config import get_settings

_PREFIX = "v1:"  # lets a later key or algorithm change recognise old values
_NONCE_BYTES = 12


def _cipher() -> AESGCM:
    return AESGCM(base64.b64decode(get_settings().field_key))


def encrypt(value: str) -> str:
    nonce = os.urandom(_NONCE_BYTES)
    return _PREFIX + base64.b64encode(nonce + _cipher().encrypt(nonce, value.encode(), None)).decode()


def decrypt(stored: str) -> str:
    if not stored.startswith(_PREFIX):
        raise ValueError("Stored value is not in the encrypted format.")
    raw = base64.b64decode(stored[len(_PREFIX) :])
    return _cipher().decrypt(raw[:_NONCE_BYTES], raw[_NONCE_BYTES:], None).decode()


class EncryptedString(TypeDecorator[str]):
    """Plain text in Python, encrypted in the database. Cannot be searched with SQL."""

    impl = String
    cache_ok = True

    def process_bind_param(self, value: str | None, dialect: object) -> str | None:
        return None if value is None else encrypt(value)

    def process_result_value(self, value: str | None, dialect: object) -> str | None:
        return None if value is None else decrypt(value)
