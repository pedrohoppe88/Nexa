from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import re
import time
from functools import wraps
from typing import Callable

from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.db.utils import InterfaceError, OperationalError
from django.http import Http404, HttpRequest, HttpResponse, JsonResponse

logger = logging.getLogger("nexa.security")


def _has_control_chars(value: str) -> bool:
    return any(ord(ch) < 32 for ch in value)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(raw: str) -> bytes | None:
    try:
        padded = raw + "=" * (-len(raw) % 4)
        return base64.urlsafe_b64decode(padded.encode("ascii"))
    except Exception:
        return None


def _jwt_signing_key() -> bytes:
    return settings.SECRET_KEY.encode("utf-8")


def _jwt_decode(token: str) -> dict | None:
    parts = token.split(".")
    if len(parts) != 3:
        return None
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_jwt_signing_key(), signing_input, hashlib.sha256).digest()
    sig = _b64url_decode(sig_b64)
    if sig is None or not hmac.compare_digest(sig, expected_sig):
        return None

    payload_raw = _b64url_decode(payload_b64)
    if payload_raw is None:
        return None
    try:
        payload = json.loads(payload_raw.decode("utf-8"))
    except json.JSONDecodeError:
        return None
    if not isinstance(payload, dict):
        return None

    exp = payload.get("exp")
    if not isinstance(exp, int):
        return None
    if exp <= int(time.time()):
        return None

    return payload


def _account_id_from_access_token(raw: str) -> int | None:
    payload = _jwt_decode(raw)
    if not payload:
        return None
    if payload.get("type") != "access":
        return None
    account_id = payload.get("account_id")
    return int(account_id) if isinstance(account_id, int) else None


def _account_id_from_bearer(request: HttpRequest) -> int | None:
    auth = request.headers.get("Authorization") or ""
    token = auth.removeprefix("Bearer ").strip() if auth.startswith("Bearer ") else ""
    if not token:
        return None
    if len(token) > 4096 or "\x00" in token or _has_control_chars(token):
        return None
    return _account_id_from_access_token(token)


def login_required(view_func):
    @wraps(view_func)
    def _wrapped_view(request, *args, **kwargs):
        account_id = _account_id_from_bearer(request)
        if account_id is None:
            return JsonResponse({"error": "unauthorized"}, status=401)
        request.account_id = account_id
        request.user_id = account_id  # Em Nexa, account_id == user_id no token
        return view_func(request, *args, **kwargs)
    return _wrapped_view


def _mask_sensitive(text: str) -> str:
    if not text:
        return text

    text = re.sub(r'((?:"|\')password(?:"|\')\s*[:=]\s*)(["\'])[^"\']*\2', r"\1\2***\2", text, flags=re.IGNORECASE)
    text = re.sub(r"(\bpassword=)[^&\s]+", r"\1***", text, flags=re.IGNORECASE)
    text = re.sub(
        r'((?:"|\')accessToken(?:"|\')\s*:\s*)(["\'])[^"\']*\2',
        r"\1\2***\2",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(r"(Authorization:\s*Bearer\s+)[^\s,;]+", r"\1***", text, flags=re.IGNORECASE)
    text = re.sub(r"(\bnexa_refresh=)[^;\s]+", r"\1***", text, flags=re.IGNORECASE)

    def _mask_email(match: re.Match) -> str:
        local = match.group(1)
        domain = match.group(2)
        prefix = local[:2] if len(local) >= 2 else local[:1]
        return f"{prefix}***@{domain}"

    text = re.sub(r"([A-Za-z0-9._%+-]{1,64})@([A-Za-z0-9.-]+\.[A-Za-z]{2,})", _mask_email, text)
    return text


class SensitiveDataFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        try:
            message = record.getMessage()
        except Exception:
            return True
        masked = _mask_sensitive(str(message))
        record.msg = masked
        record.args = ()
        return True


class ApiExceptionMiddleware:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        try:
            return self.get_response(request)
        except Exception as exc:
            if not request.path.startswith("/api/"):
                raise
            if isinstance(exc, Http404):
                return JsonResponse({"error": "not_found"}, status=404)
            if isinstance(exc, PermissionDenied):
                return JsonResponse({"error": "forbidden"}, status=403)
            if isinstance(exc, (OperationalError, InterfaceError)):
                logger.exception("api_unavailable method=%s path=%s", request.method, request.path)
                return JsonResponse({"error": "service_unavailable"}, status=503)
            logger.exception("api_error method=%s path=%s", request.method, request.path)
            return JsonResponse({"error": "server_error"}, status=500)


class AdminAccessLogMiddleware:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        response = self.get_response(request)
        if request.path.startswith("/admin"):
            user = getattr(request, "user", None)
            username = ""
            if user is not None and getattr(user, "is_authenticated", False):
                username = str(getattr(user, "get_username", lambda: "")() or "")
            ip = str(request.META.get("REMOTE_ADDR") or "")
            logger.info(
                "admin_access method=%s path=%s status=%s user=%s ip=%s",
                request.method,
                request.path,
                int(getattr(response, "status_code", 0) or 0),
                username,
                ip,
            )
        return response


class SecurityHeadersMiddleware:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        response = self.get_response(request)

        response.setdefault("X-Content-Type-Options", "nosniff")
        response.setdefault("X-Frame-Options", "DENY")
        response.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        response.setdefault("Cross-Origin-Resource-Policy", "same-site")
        response.setdefault(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
        )

        allowed_origins = list(getattr(settings, "CORS_ALLOWED_ORIGINS", []) or [])
        connect_src = ["'self'"] + allowed_origins
        csp = (
            "default-src 'self'; "
            "base-uri 'self'; "
            "frame-ancestors 'none'; "
            "object-src 'none'; "
            "img-src 'self' data: blob:; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com data:; "
            f"connect-src {' '.join(connect_src)}"
        )
        response.setdefault("Content-Security-Policy", csp)

        return response


class CorsMiddleware:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        origin = request.headers.get("Origin")
        allowed = origin is not None and origin in getattr(settings, "CORS_ALLOWED_ORIGINS", [])

        if request.method == "OPTIONS" and allowed:
            response = HttpResponse(status=204)
        else:
            response = self.get_response(request)

        if allowed:
            response["Access-Control-Allow-Origin"] = origin
            response["Vary"] = "Origin"
            response["Access-Control-Allow-Methods"] = "GET,POST,PUT,PATCH,DELETE,OPTIONS"
            response["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
            response["Access-Control-Allow-Credentials"] = "true"

        return response

