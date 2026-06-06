from __future__ import annotations

import logging
import re
from typing import Callable

from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.db.utils import InterfaceError, OperationalError
from django.http import Http404, HttpRequest, HttpResponse, JsonResponse

logger = logging.getLogger("nexa.security")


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

