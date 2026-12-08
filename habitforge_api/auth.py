"""
Zero-Database Local Authentication & Session Token Service for HabitForge.

- Persists local user accounts atomically in HabitForgeData/accounts.json.
- Hashes passwords server-side with hashlib.scrypt + 16-byte cryptographic salt.
- Issues HMAC-SHA256 signed Bearer session tokens verified strictly server-side
  with constant-time comparison and immediate logout revocation.
- Uses process environment HABITFORGE_AUTH_SECRET if configured, or an in-memory
  cryptographically random 32-byte fallback key (never hardcoded or written to disk).
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from django.http import HttpRequest, JsonResponse

from .storage import LocalJsonStorage, generate_id

_AUTH_LOCK = threading.RLock()
_FALLBACK_SECRET = secrets.token_bytes(32)
_REVOKED_JTIS: Dict[str, float] = {}
_TOKEN_TTL_SECONDS = 12 * 60 * 60  # 12 hours

_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")


def _get_signing_key() -> bytes:
    env_secret = os.environ.get("HABITFORGE_AUTH_SECRET", "").strip()
    if env_secret:
        return env_secret.encode("utf-8")
    return _FALLBACK_SECRET


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> Optional[bytes]:
    try:
        padding = "=" * (-len(encoded) % 4)
        return base64.urlsafe_b64decode(encoded + padding)
    except Exception:
        return None


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    n, r, p = 16384, 8, 1
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=n,
        r=r,
        p=p,
        dklen=32,
    )
    return f"scrypt${n}${r}${p}${salt.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        parts = stored_hash.split("$")
        if len(parts) != 6 or parts[0] != "scrypt":
            return False
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt = bytes.fromhex(parts[4])
        expected = bytes.fromhex(parts[5])
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=n,
            r=r,
            p=p,
            dklen=len(expected),
        )
        return hmac.compare_digest(derived, expected)
    except Exception:
        return False


def validate_registration_input(
    payload: Any,
) -> Tuple[Optional[Dict[str, str]], List[str]]:
    errors: List[str] = []
    if not isinstance(payload, dict):
        return None, ["Registration payload must be a JSON object."]

    name = str(payload.get("name", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))

    if not name or len(name) > 80:
        errors.append("Name is required and must be 1 to 80 characters.")
    if not email or len(email) > 120 or not _EMAIL_RE.match(email):
        errors.append("Please enter a valid email address.")
    if len(password) < 8 or len(password) > 128:
        errors.append("Password must be between 8 and 128 characters.")

    if errors:
        return None, errors
    return {"name": name, "email": email, "password": password}, []


def validate_login_input(
    payload: Any,
) -> Tuple[Optional[Dict[str, str]], List[str]]:
    errors: List[str] = []
    if not isinstance(payload, dict):
        return None, ["Login payload must be a JSON object."]

    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))

    if not email or len(email) > 120:
        errors.append("Email address is required.")
    if not password or len(password) > 128:
        errors.append("Password is required.")

    if errors:
        return None, errors
    return {"email": email, "password": password}, []


def _prune_revoked() -> None:
    now = time.time()
    expired = [jti for jti, exp in _REVOKED_JTIS.items() if exp <= now]
    for jti in expired:
        _REVOKED_JTIS.pop(jti, None)


def issue_bearer_token(user: Dict[str, Any]) -> str:
    now = int(time.time())
    claims = {
        "uid": str(user["id"]),
        "email": str(user["email"]),
        "name": str(user["name"]),
        "iat": now,
        "exp": now + _TOKEN_TTL_SECONDS,
        "jti": secrets.token_hex(12),
    }
    payload_b64 = _b64url_encode(
        json.dumps(claims, separators=(",", ":"), sort_keys=True).encode("utf-8")
    )
    sig = hmac.new(
        _get_signing_key(),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def verify_bearer_token(token: str) -> Optional[Dict[str, Any]]:
    if not token or "." not in token:
        return None
    parts = token.split(".")
    if len(parts) != 2:
        return None
    payload_b64, sig_b64 = parts
    expected_sig = hmac.new(
        _get_signing_key(),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    provided_sig = _b64url_decode(sig_b64)
    if provided_sig is None or not hmac.compare_digest(expected_sig, provided_sig):
        return None

    raw_payload = _b64url_decode(payload_b64)
    if raw_payload is None:
        return None
    try:
        claims = json.loads(raw_payload.decode("utf-8"))
    except Exception:
        return None

    if not isinstance(claims, dict):
        return None
    exp = claims.get("exp")
    jti = claims.get("jti")
    if not isinstance(exp, (int, float)) or exp <= time.time():
        return None
    if not isinstance(jti, str) or not jti:
        return None

    with _AUTH_LOCK:
        _prune_revoked()
        if jti in _REVOKED_JTIS:
            return None

    return claims


def revoke_bearer_token(token: str) -> None:
    claims = verify_bearer_token(token)
    if not claims:
        return
    with _AUTH_LOCK:
        _prune_revoked()
        _REVOKED_JTIS[str(claims["jti"])] = float(claims["exp"])


def extract_bearer_token(request: HttpRequest) -> Optional[str]:
    header = request.META.get("HTTP_AUTHORIZATION", "")
    if not isinstance(header, str):
        return None
    parts = header.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
        return parts[1].strip()
    return None


def get_authenticated_user(
    request: HttpRequest, storage: LocalJsonStorage
) -> Optional[Dict[str, Any]]:
    token = extract_bearer_token(request)
    if not token:
        return None
    claims = verify_bearer_token(token)
    if not claims:
        return None

    accounts = storage.load_accounts()
    uid = claims.get("uid")
    for acc in accounts:
        if acc.get("id") == uid:
            return public_user(acc)
    return None


def require_authenticated(
    request: HttpRequest, storage: LocalJsonStorage
) -> Tuple[Optional[Dict[str, Any]], Optional[JsonResponse]]:
    user = get_authenticated_user(request, storage)
    if user is None:
        return None, JsonResponse(
            {"error": "Authentication required. Please sign in to continue."},
            status=401,
        )
    return user, None


def public_user(account: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": str(account.get("id", "")),
        "name": str(account.get("name", "")),
        "email": str(account.get("email", "")),
        "createdAt": str(account.get("createdAt", "")),
    }


def register_local_account(
    storage: LocalJsonStorage, name: str, email: str, password: str
) -> Tuple[Optional[Dict[str, Any]], Optional[str], int]:
    with _AUTH_LOCK:
        accounts = storage.load_accounts()
        for existing in accounts:
            if str(existing.get("email", "")).strip().lower() == email:
                return None, "An account with this email already exists. Please sign in.", 409

        now = datetime.utcnow().isoformat() + "Z"
        account = {
            "id": generate_id("usr"),
            "name": name,
            "email": email,
            "passwordHash": hash_password(password),
            "createdAt": now,
        }
        accounts.append(account)
        storage.save_accounts(accounts)
        return public_user(account), None, 201


def authenticate_local_account(
    storage: LocalJsonStorage, email: str, password: str
) -> Optional[Dict[str, Any]]:
    with _AUTH_LOCK:
        accounts = storage.load_accounts()
        for acc in accounts:
            if str(acc.get("email", "")).strip().lower() == email:
                if verify_password(password, str(acc.get("passwordHash", ""))):
                    return public_user(acc)
                return None
        # Perform dummy scrypt verification to reduce timing differences
        hash_password(password)
        return None
