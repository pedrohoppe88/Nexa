import base64
import hashlib
import hmac
import json
import logging
import re
import secrets
import time
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt

from nexa_backend.dashboard_cache import (
    acquire_dashboard_cache_lock,
    get_dashboard_summary,
    release_dashboard_cache_lock,
    set_dashboard_summary,
    wait_for_dashboard_summary,
)
from nexa_backend.db_accounts import (
    authenticate_account,
    clear_login_failures,
    create_account,
    create_or_reset_client_portal_account,
    delete_account,
    get_account_consents,
    get_account_by_id,
    get_client_portal_context,
    get_login_retry_after_seconds,
    issue_refresh_token,
    record_login_failure,
    revoke_refresh_token,
    set_account_consents,
    rotate_refresh_token,
)
from nexa_backend.db_clients import (
    add_client_purchase,
    create_client,
    dashboard_sales_summary,
    delete_client,
    delete_client_purchase,
    get_client,
    get_client_by_phone,
    list_client_purchases,
    list_client_options,
    list_sales,
    list_clients,
    update_client,
)
from nexa_backend.db_products import (
    create_product,
    delete_product,
    get_product,
    list_products,
    list_product_options,
    update_product,
)
from nexa_backend.db_inventory import (
    register_movement,
    get_batches_fefo,
    get_movements,
    get_stock_summary,
    get_inventory_alerts,
    create_loss_reason,
    list_loss_reasons,
    delete_loss_reason,
)
from nexa_backend.db_logs import create_audit_log, list_audit_logs
from nexa_backend.db_finance import (
    create_finance_category,
    create_finance_transaction,
    create_payable,
    create_payment_method,
    delete_finance_category,
    delete_finance_transaction,
    finance_summary,
    list_finance_categories,
    list_finance_transactions,
    list_payment_methods,
    list_payables,
    list_receivables,
    pay_payable,
    pay_receivable,
    set_payment_method_active,
    update_finance_transaction,
)

logger = logging.getLogger("nexa.security")


def _json_body(request: HttpRequest) -> dict:
    if not request.body:
        return {}
    try:
        payload = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return {}
    return payload if isinstance(payload, dict) else {}


def _pagination_params(
    request: HttpRequest,
    *,
    default_page_size: int = 50,
) -> tuple[int, int] | None:
    try:
        page = int(request.GET.get("page", "1"))
        page_size = int(request.GET.get("pageSize", str(default_page_size)))
    except ValueError:
        return None
    if page < 1 or page_size < 1 or page_size > 100:
        return None
    return page, page_size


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


def _jwt_encode(payload: dict, *, ttl_seconds: int) -> str:
    now = int(time.time())
    body = dict(payload)
    body.setdefault("iat", now)
    body.setdefault("exp", now + int(ttl_seconds))

    header = {"alg": "HS256", "typ": "JWT"}
    header_json = json.dumps(header, separators=(",", ":"), sort_keys=True).encode("utf-8")
    payload_json = json.dumps(body, separators=(",", ":"), sort_keys=True).encode("utf-8")
    header_b64 = _b64url_encode(header_json)
    payload_b64 = _b64url_encode(payload_json)
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    signature = hmac.new(_jwt_signing_key(), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(signature)}"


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


def _access_token_for_account_id(account_id: int, role: str = "user") -> str:
    return _jwt_encode(
        {
            "type": "access",
            "account_id": int(account_id),
            "sub": str(int(account_id)),
            "role": str(role),
        },
        ttl_seconds=int(getattr(settings, "AUTH_ACCESS_TOKEN_TTL_SECONDS", 900)),
    )


def _account_id_from_access_token(raw: str, request: HttpRequest | None = None) -> int | None:
    payload = _jwt_decode(raw)
    if not payload:
        return None
    if payload.get("type") != "access":
        return None
    account_id = payload.get("account_id")
    role = payload.get("role", "user")
    if not isinstance(account_id, int):
        return None
    
    if request:
        request.account_id = int(account_id)
        request.user_id = int(account_id)
        request.user_role = str(role)
        
    return int(account_id)


def _account_id_from_bearer(request: HttpRequest) -> int | None:
    auth = request.headers.get("Authorization") or ""
    token = auth.removeprefix("Bearer ").strip() if auth.startswith("Bearer ") else ""
    if not token:
        return None
    if len(token) > 4096 or "\x00" in token or _has_control_chars(token):
        return None
    return _account_id_from_access_token(token, request=request)


def _is_strong_password(password: str) -> bool:
    if len(password) < 12:
        return False
    if not re.search(r"[a-z]", password):
        return False
    if not re.search(r"[A-Z]", password):
        return False
    if not re.search(r"[0-9]", password):
        return False
    if not re.search(r"[^A-Za-z0-9\s]", password):
        return False
    return True


def _has_control_chars(value: str) -> bool:
    return any(ord(ch) < 32 for ch in value)


def _client_ip(request: HttpRequest) -> str:
    forwarded = request.headers.get("X-Forwarded-For") or ""
    if forwarded:
        ip = forwarded.split(",")[0].strip()
    else:
        ip = str(request.META.get("REMOTE_ADDR") or "")
    if not ip or "\x00" in ip or _has_control_chars(ip) or len(ip) > 128:
        return ""
    return ip


def _is_valid_email(email: str) -> bool:
    if not email:
        return False
    if len(email) > 254:
        return False
    if " " in email or "\t" in email or "\n" in email or "\r" in email:
        return False
    if "\x00" in email:
        return False
    if _has_control_chars(email):
        return False
    return re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email) is not None


def _is_valid_name(name: str) -> bool:
    if not name:
        return False
    if len(name) > 120:
        return False
    if "\x00" in name or _has_control_chars(name):
        return False
    return True


def _normalize_person_name(name: str) -> str:
    raw = str(name or "").strip()
    if not raw:
        return ""

    def cap(value: str) -> str:
        lower = str(value or "").lower()
        if not lower:
            return ""
        return lower[:1].upper() + lower[1:]

    tokens = [p for p in re.split(r"\s+", raw) if p]
    normalized = []
    for token in tokens:
        hyphen_parts = []
        for part in token.split("-"):
            hyphen_parts.append("'".join(cap(x) for x in part.split("'")))
        normalized.append("-".join(hyphen_parts))
    return " ".join(normalized)


def _normalize_phone_br(phone: str) -> str:
    raw = str(phone or "").strip()
    if not raw:
        return ""
    digits = re.sub(r"\D", "", raw)
    if not digits:
        return ""
    if len(digits) >= 12 and digits.startswith("55"):
        digits = digits[2:]
    if len(digits) == 11:
        ddd = digits[:2]
        first = digits[2:7]
        last = digits[7:11]
        return f"({ddd}) {first}-{last}"
    if len(digits) == 10:
        ddd = digits[:2]
        first = digits[2:6]
        last = digits[6:10]
        return f"({ddd}) {first}-{last}"
    return raw


def _normalize_cpf_cnpj(value: str) -> str:
    return re.sub(r"\D", "", str(value or ""))


def _is_valid_cpf_cnpj(value: str) -> bool:
    digits = _normalize_cpf_cnpj(value)
    return len(digits) in (11, 14)

def _is_valid_cpf(value: str) -> bool:
    return len(_normalize_cpf_cnpj(value)) == 11


def _is_valid_cnpj(value: str) -> bool:
    return len(_normalize_cpf_cnpj(value)) == 14


def _normalize_client_type(value: str) -> str:
    raw = str(value or "").strip().lower().replace("_", " ")
    raw = re.sub(r"\s+", " ", raw)
    mapping = {
        "pessoa fisica": "Pessoa física",
        "pessoa física": "Pessoa física",
        "restaurante": "Restaurante",
        "mercado": "Mercado",
        "emporio": "Empório",
        "empório": "Empório",
        "distribuidor": "Distribuidor",
    }
    return mapping.get(raw, "")


def _is_valid_birth_date(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    try:
        parsed = date.fromisoformat(raw)
    except ValueError:
        return False
    return parsed <= date.today()


def _normalize_state(value: str) -> str:
    return str(value or "").strip().upper()


def _is_valid_state(value: str) -> bool:
    raw = _normalize_state(value)
    return bool(re.match(r"^[A-Z]{2}$", raw))


def _is_valid_city(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    if len(raw) > 120:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _is_valid_address(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    if len(raw) > 240:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _normalize_cep(value: str) -> str:
    return re.sub(r"\D", "", str(value or ""))


def _is_valid_cep(value: str) -> bool:
    return len(_normalize_cep(value)) == 8


def _is_valid_address_street(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    if len(raw) > 120:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _is_valid_address_number(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    if len(raw) > 20:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _is_valid_address_complement(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return True
    if len(raw) > 60:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _is_valid_address_neighborhood(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    if len(raw) > 120:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _is_valid_social(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    if len(raw) > 120:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _is_valid_company(company: str) -> bool:
    if not company:
        return True
    if len(company) > 120:
        return False
    if "\x00" in company or _has_control_chars(company):
        return False
    return True


def _is_valid_phone(phone: str) -> bool:
    if not phone:
        return True
    if len(phone) > 40:
        return False
    if "\x00" in phone or _has_control_chars(phone):
        return False
    return True


def _is_valid_client_status(status: str) -> bool:
    return status in ("ativo", "inativo")


def _valid_iso_date(value: str) -> bool:
    if not value:
        return True
    if len(value) > 20 or "\x00" in value or _has_control_chars(value):
        return False
    try:
        date.fromisoformat(value)
        return True
    except ValueError:
        return False


def _is_valid_password(password: str) -> bool:
    if not password:
        return False
    if len(password) > 128:
        return False
    if "\x00" in password:
        return False
    if _has_control_chars(password):
        return False
    return True


def _is_plausible_refresh_token(raw: str) -> bool:
    if not raw:
        return False
    if len(raw) > 2048:
        return False
    if _has_control_chars(raw) or "\x00" in raw:
        return False
    return True


def _allowed_cookie_origin(request: HttpRequest) -> bool:
    origin = request.headers.get("Origin")
    if origin is None:
        return True
    return origin in getattr(settings, "CORS_ALLOWED_ORIGINS", [])


def _no_store(response: JsonResponse) -> None:
    response["Cache-Control"] = "no-store"
    response["Pragma"] = "no-cache"


def _set_refresh_cookie(response: JsonResponse, refresh_token: str) -> None:
    response.set_cookie(
        "nexa_refresh",
        refresh_token,
        httponly=True,
        secure=bool(getattr(settings, "AUTH_COOKIE_SECURE", not settings.DEBUG)),
        samesite=str(getattr(settings, "AUTH_COOKIE_SAMESITE", "Lax")),
        max_age=int(getattr(settings, "AUTH_REFRESH_TOKEN_TTL_SECONDS", 60 * 60 * 24 * 7)),
        path="/api/auth",
    )


def _clear_refresh_cookie(response: JsonResponse) -> None:
    response.set_cookie(
        "nexa_refresh",
        "",
        httponly=True,
        secure=bool(getattr(settings, "AUTH_COOKIE_SECURE", not settings.DEBUG)),
        samesite=str(getattr(settings, "AUTH_COOKIE_SAMESITE", "Lax")),
        max_age=0,
        path="/api/auth",
    )


def health(_: HttpRequest) -> JsonResponse:
    return JsonResponse({"ok": True})


def _digits(value: str) -> str:
    return "".join(ch for ch in str(value or "") if ch.isdigit())


def _hmac_hex(*, secret: str, body: bytes) -> str:
    return hmac.new(str(secret).encode("utf-8"), body, hashlib.sha256).hexdigest()


def _verify_whatsapp_signature(request: HttpRequest) -> bool:
    secret = str(getattr(settings, "WHATSAPP_SHARED_SECRET", "") or "")
    if not secret:
        return False

    signature = str(request.headers.get("X-Nexa-Signature") or "").strip()
    if not signature or len(signature) > 128 or "\x00" in signature or _has_control_chars(signature):
        return False

    expected = _hmac_hex(secret=secret, body=bytes(request.body or b""))
    return hmac.compare_digest(signature, expected)


def _parse_amount_cents(text: str) -> int | None:
    raw = str(text or "").strip()
    if not raw:
        return None

    m = re.search(r"(?i)\\b(?:pedido|comprar|compra)\\s+([0-9]{1,9}(?:[\\.,][0-9]{1,2})?)\\b", raw)
    if not m:
        return None

    value = m.group(1).replace(".", "").replace(",", ".")
    try:
        cents = int(round(float(value) * 100))
    except ValueError:
        return None

    if cents < 0 or cents > 10_000_000_000:
        return None
    return cents


def _send_via_baileys(*, to_digits: str, text: str) -> tuple[bool, int | None, str | None, dict | None]:
    base = str(getattr(settings, "WHATSAPP_BAILEYS_BASE_URL", "") or "").strip()
    secret = str(getattr(settings, "WHATSAPP_SHARED_SECRET", "") or "")
    if not base or not secret:
        return False, None, "missing_config", None

    url = base.rstrip("/") + "/send"
    payload = json.dumps({"to": str(to_digits), "text": str(text)}, separators=(",", ":")).encode("utf-8")
    req = Request(url, data=payload, method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("X-Nexa-Signature", _hmac_hex(secret=secret, body=payload))

    try:
        with urlopen(req, timeout=8) as resp:
            status = int(getattr(resp, "status", 200))
            body = resp.read(64_000)
            try:
                data = json.loads(body.decode("utf-8"))
            except Exception:
                data = None
            return 200 <= status < 300, status, None, data if isinstance(data, dict) else None
    except HTTPError as exc:
        status = int(getattr(exc, "code", 0) or 0) or None
        try:
            body = exc.read(4096)
            data = json.loads(body.decode("utf-8"))
            remote_error = str(data.get("error") or "") if isinstance(data, dict) else None
        except Exception:
            remote_error = None
        return False, status, remote_error, None
    except (URLError, TimeoutError):
        return False, None, "unreachable", None


def _fetch_baileys_json(path: str) -> dict | None:
    base = str(getattr(settings, "WHATSAPP_BAILEYS_BASE_URL", "") or "").strip()
    if not base:
        return None

    url = base.rstrip("/") + str(path)
    req = Request(url, method="GET")

    try:
        with urlopen(req, timeout=6) as resp:
            raw = resp.read(64_000)
    except (HTTPError, URLError, TimeoutError):
        return None

    try:
        data = json.loads(raw.decode("utf-8"))
    except Exception:
        return None

    return data if isinstance(data, dict) else None


def _call_ai_service(*, message: str, phone: str) -> str | None:
    base = str(getattr(settings, "AI_SERVICE_BASE_URL", "") or "").strip()
    if not base:
        return None
    url = base.rstrip("/") + "/api/ai/chat"
    payload = json.dumps({"message": str(message), "phone": str(phone)}, separators=(",", ":")).encode("utf-8")
    req = Request(url, data=payload, method="POST")
    req.add_header("Content-Type", "application/json")
    try:
        with urlopen(req, timeout=12) as resp:
            status = int(getattr(resp, "status", 200))
            if 200 <= status < 300:
                body = resp.read(64_000)
                data = json.loads(body.decode("utf-8"))
                return str(data.get("reply") or "")
    except Exception as e:
        logger.error(f"Falha ao chamar o serviço de IA: {e}")
    return None


@csrf_exempt
def whatsapp_inbound_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    if not getattr(settings, "WHATSAPP_SHARED_SECRET", ""):
        return JsonResponse({"error": "service_unavailable"}, status=503)

    if not _verify_whatsapp_signature(request):
        return JsonResponse({"error": "unauthorized"}, status=401)

    data = _json_body(request)
    from_raw = str(data.get("from") or "").strip()
    text = str(data.get("text") or "").strip()

    if not from_raw or len(from_raw) > 128 or "\x00" in from_raw or _has_control_chars(from_raw):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if text and (len(text) > 4000 or "\x00" in text or _has_control_chars(text)):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    account_id = int(getattr(settings, "WHATSAPP_DEFAULT_ACCOUNT_ID", 1))
    phone_digits = _digits(from_raw)
    client = get_client_by_phone(account_id=int(account_id), phone_digits=phone_digits)

    if client is None:
        reply = (
            "Olá! Não encontrei seu cadastro.\n"
            "Peça para a equipe cadastrar seu telefone no Nexa para registrar pedidos por aqui."
        )
        return JsonResponse({"replyText": reply})

    name = str(client.get("name") or "").strip()

    if getattr(settings, "WHATSAPP_USE_AI", False):
        ai_reply = _call_ai_service(message=text, phone=phone_digits)
        if ai_reply:
            return JsonResponse({"replyText": ai_reply})

    amount_cents = _parse_amount_cents(text)
    if amount_cents is not None:
        notes = f"WhatsApp: {text}".strip()
        if len(notes) > 500:
            notes = notes[:500]
        purchase = add_client_purchase(
            account_id=int(account_id),
            client_id=int(client.get("id")),
            purchased_at=None,
            amount_cents=int(amount_cents),
            notes=notes or None,
        )
        cents = int(purchase.get("amountCents") or 0)
        reply = (
            f"Pedido registrado, {name or 'cliente'}.\n"
            f"Valor: R$ {cents / 100:.2f}".replace(".", ",")
            + f"\nCódigo: #{int(purchase.get('id'))}"
        )
        return JsonResponse({"replyText": reply, "purchaseId": int(purchase.get("id"))})

    reply = (
        f"Olá, {name or 'cliente'}.\n"
        "Para registrar um pedido, envie:\n"
        "pedido 120,50"
    )
    return JsonResponse({"replyText": reply})


@csrf_exempt
def whatsapp_send_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    if not getattr(settings, "WHATSAPP_SHARED_SECRET", ""):
        return JsonResponse({"error": "service_unavailable"}, status=503)

    data = _json_body(request)
    to_raw = str(data.get("to") or "").strip()
    text = str(data.get("text") or "").strip()

    if not to_raw or len(to_raw) > 64 or "\x00" in to_raw or _has_control_chars(to_raw):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if not text or len(text) > 2000 or "\x00" in text or _has_control_chars(text):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    to_digits = _digits(to_raw)
    if len(to_digits) < 8 or len(to_digits) > 15:
        return JsonResponse({"error": "invalid_payload"}, status=400)

    health = _fetch_baileys_json("/health")
    if health is None:
        return JsonResponse({"error": "whatsapp_service_unreachable"}, status=502)

    state = str(health.get("state") or "").strip().lower()
    if state != "open":
        return JsonResponse({"error": "not_connected"}, status=503)

    ok, upstream_status, upstream_error, upstream_payload = _send_via_baileys(to_digits=to_digits, text=text)
    if not ok:
        if upstream_status == 401:
            return JsonResponse({"error": "whatsapp_gateway_unauthorized"}, status=502)
        if upstream_status == 400 and upstream_error == "not_on_whatsapp":
            return JsonResponse({"error": "not_on_whatsapp"}, status=400)
        if upstream_status == 503 or upstream_error == "not_connected":
            return JsonResponse({"error": "not_connected"}, status=503)
        return JsonResponse({"error": "bad_gateway"}, status=502)

    response_body = {"ok": True}
    if isinstance(upstream_payload, dict):
        delivery = upstream_payload.get("delivery")
        message_id = upstream_payload.get("messageId")
        ack = upstream_payload.get("ack")
        if delivery in {"sent", "queued"}:
            response_body["delivery"] = delivery
        if isinstance(message_id, str) and message_id:
            response_body["messageId"] = message_id
        if isinstance(ack, int):
            response_body["ack"] = ack

    response = JsonResponse(response_body)
    _no_store(response)
    return response


@csrf_exempt
def whatsapp_status_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    if not getattr(settings, "WHATSAPP_SHARED_SECRET", ""):
        return JsonResponse({"error": "service_unavailable"}, status=503)

    data = _fetch_baileys_json("/health")
    if data is None:
        return JsonResponse({"error": "bad_gateway"}, status=502)

    state = str(data.get("state") or "")
    response = JsonResponse({"ok": True, "state": state})
    _no_store(response)
    return response


@csrf_exempt
def whatsapp_qr_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    if not getattr(settings, "WHATSAPP_SHARED_SECRET", ""):
        return JsonResponse({"error": "service_unavailable"}, status=503)

    data = _fetch_baileys_json("/qr")
    if data is None:
        return JsonResponse({"error": "bad_gateway"}, status=502)

    qr = data.get("qr")
    if qr is not None:
        qr = str(qr)
        if len(qr) > 4096 or "\x00" in qr or _has_control_chars(qr):
            qr = None

    response = JsonResponse({"qr": qr})
    _no_store(response)
    return response


@csrf_exempt
def register_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)
    if not _allowed_cookie_origin(request):
        return JsonResponse({"error": "forbidden"}, status=403)

    data = _json_body(request)
    email = str(data.get("email") or "").strip()
    password = str(data.get("password") or "")
    name = str(data.get("name") or "").strip()
    company = str(data.get("company") or "").strip()
    terms_accepted = data.get("termsAccepted")
    privacy_accepted = data.get("privacyAccepted")

    if not _is_valid_email(email) or not _is_valid_name(name) or not _is_valid_company(company):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if not _is_valid_password(password):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if not _is_strong_password(password):
        return JsonResponse({"error": "weak_password"}, status=400)
    if not isinstance(terms_accepted, bool) or not isinstance(privacy_accepted, bool):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if not terms_accepted or not privacy_accepted:
        return JsonResponse({"error": "consent_required"}, status=400)

    try:
        account_id = create_account(email=email, password=password, name=name, company=company or None)
    except ValueError as exc:
        if str(exc) == "email_exists":
            logger.warning("security_alert type=register_conflict email=%s ip=%s", email, _client_ip(request))
            create_audit_log(None, "security_alert", "WARNING", f"Register conflict: {email}", ip_address=_client_ip(request), metadata={"email": email})
            return JsonResponse({"error": "email_exists"}, status=409)
        logger.error("security_alert type=register_failed email=%s ip=%s", email, _client_ip(request))
        create_audit_log(None, "security_alert", "ERROR", f"Register failed: {email}", ip_address=_client_ip(request), metadata={"email": email})
        return JsonResponse({"error": "register_failed"}, status=400)

    user = get_account_by_id(account_id)
    set_account_consents(
        account_id=int(account_id),
        terms_version=str(getattr(settings, "TERMS_VERSION", "")),
        privacy_version=str(getattr(settings, "PRIVACY_POLICY_VERSION", "")),
        accept_terms=True,
        accept_privacy=True,
    )
    access_token = _access_token_for_account_id(account_id, role=user.get("role", "user"))
    existing_refresh = request.COOKIES.get("nexa_refresh") or ""
    if existing_refresh and _is_plausible_refresh_token(existing_refresh):
        revoke_refresh_token(token=existing_refresh)
    refresh_token = issue_refresh_token(
        account_id=int(account_id),
        ttl_seconds=int(getattr(settings, "AUTH_REFRESH_TOKEN_TTL_SECONDS", 60 * 60 * 24 * 7)),
    )
    response = JsonResponse({"accessToken": access_token, "user": user})
    _no_store(response)
    _set_refresh_cookie(response, refresh_token)
    logger.info("auth_event type=register_success account_id=%s email=%s ip=%s", int(account_id), email, _client_ip(request))
    return response


@csrf_exempt
def login_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)
    if not _allowed_cookie_origin(request):
        return JsonResponse({"error": "forbidden"}, status=403)

    data = _json_body(request)
    email = str(data.get("email") or "").strip()
    password = str(data.get("password") or "")
    if not _is_valid_email(email) or not _is_valid_password(password):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    max_attempts = int(getattr(settings, "AUTH_LOGIN_MAX_ATTEMPTS", 5))
    lock_minutes = int(getattr(settings, "AUTH_LOGIN_LOCK_MINUTES", 15))

    retry_after = get_login_retry_after_seconds(identifier=email)
    if retry_after is not None and retry_after > 0:
        logger.warning(
            "security_alert type=login_rate_limited email=%s ip=%s retry_after=%s",
            email,
            _client_ip(request),
            int(retry_after),
        )
        create_audit_log(None, "security_alert", "WARNING", f"Login rate limited: {email}", ip_address=_client_ip(request), metadata={"email": email, "retry_after": int(retry_after)})
        return JsonResponse(
            {"error": "too_many_attempts", "retryAfterSeconds": int(retry_after)},
            status=429,
        )

    res = authenticate_account(email=email, password=password)
    if res is None:
        retry_after = record_login_failure(
            identifier=email,
            max_attempts=max_attempts,
            lock_minutes=lock_minutes,
        )
        if retry_after is not None and retry_after > 0:
            logger.error(
                "security_alert type=login_lockout email=%s ip=%s retry_after=%s",
                email,
                _client_ip(request),
                int(retry_after),
            )
            create_audit_log(None, "security_alert", "ERROR", f"Login lockout: {email}", ip_address=_client_ip(request), metadata={"email": email, "retry_after": int(retry_after)})
            return JsonResponse(
                {"error": "too_many_attempts", "retryAfterSeconds": int(retry_after)},
                status=429,
            )
        logger.warning("security_alert type=login_failed email=%s ip=%s", email, _client_ip(request))
        create_audit_log(None, "security_alert", "WARNING", f"Login failed: {email}", ip_address=_client_ip(request), metadata={"email": email})
        return JsonResponse({"error": "invalid_credentials"}, status=401)

    account_id, role = res
    clear_login_failures(identifier=email)
    user = get_account_by_id(account_id)
    access_token = _access_token_for_account_id(account_id, role=role)
    existing_refresh = request.COOKIES.get("nexa_refresh") or ""
    if existing_refresh and _is_plausible_refresh_token(existing_refresh):
        revoke_refresh_token(token=existing_refresh)
    refresh_token = issue_refresh_token(
        account_id=int(account_id),
        ttl_seconds=int(getattr(settings, "AUTH_REFRESH_TOKEN_TTL_SECONDS", 60 * 60 * 24 * 7)),
    )
    response = JsonResponse({"accessToken": access_token, "user": user})
    _no_store(response)
    _set_refresh_cookie(response, refresh_token)
    logger.info("auth_event type=login_success account_id=%s email=%s ip=%s", int(account_id), email, _client_ip(request))
    return response


@csrf_exempt
def refresh_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)
    if not _allowed_cookie_origin(request):
        return JsonResponse({"error": "forbidden"}, status=403)

    current_refresh = request.COOKIES.get("nexa_refresh") or ""
    if not current_refresh:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if not _is_plausible_refresh_token(current_refresh):
        logger.info("refresh_rejected ip=%s", _client_ip(request))
        response = JsonResponse({"error": "unauthorized"}, status=401)
        _clear_refresh_cookie(response)
        return response

    account_id, new_refresh = rotate_refresh_token(
        current_token=current_refresh,
        ttl_seconds=int(getattr(settings, "AUTH_REFRESH_TOKEN_TTL_SECONDS", 60 * 60 * 24 * 7)),
    )
    if account_id is None or new_refresh is None:
        response = JsonResponse({"error": "unauthorized"}, status=401)
        _clear_refresh_cookie(response)
        return response

    user = get_account_by_id(int(account_id))
    access_token = _access_token_for_account_id(int(account_id), role=user.get("role", "user"))
    response = JsonResponse({"accessToken": access_token, "user": user})
    _no_store(response)
    _set_refresh_cookie(response, new_refresh)
    return response


@csrf_exempt
def logout_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)
    if not _allowed_cookie_origin(request):
        return JsonResponse({"error": "forbidden"}, status=403)

    current_refresh = request.COOKIES.get("nexa_refresh") or ""
    if current_refresh and _is_plausible_refresh_token(current_refresh):
        revoke_refresh_token(token=current_refresh)
    else:
        logger.warning("security_alert type=invalid_logout_token ip=%s", _client_ip(request))

    response = JsonResponse({"ok": True})
    _no_store(response)
    _clear_refresh_cookie(response)
    logger.info("auth_event type=logout ip=%s", _client_ip(request))
    return response


def me_view(request: HttpRequest) -> JsonResponse:
    auth = request.headers.get("Authorization") or ""
    token = auth.removeprefix("Bearer ").strip() if auth.startswith("Bearer ") else ""
    if not token:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if len(token) > 4096 or "\x00" in token or _has_control_chars(token):
        return JsonResponse({"error": "unauthorized"}, status=401)

    account_id = _account_id_from_access_token(token)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    user = get_account_by_id(account_id)
    response = JsonResponse({"user": user})
    _no_store(response)
    return response


def privacy_consents_view(request: HttpRequest) -> JsonResponse:
    if request.method == "GET":
        auth = request.headers.get("Authorization") or ""
        token = auth.removeprefix("Bearer ").strip() if auth.startswith("Bearer ") else ""
        if not token or len(token) > 4096 or "\x00" in token or _has_control_chars(token):
            return JsonResponse({"error": "unauthorized"}, status=401)
        account_id = _account_id_from_access_token(token)
        if account_id is None:
            return JsonResponse({"error": "unauthorized"}, status=401)
        consent = get_account_consents(int(account_id))
        response = JsonResponse({"consents": consent})
        _no_store(response)
        return response

    if request.method == "POST":
        auth = request.headers.get("Authorization") or ""
        token = auth.removeprefix("Bearer ").strip() if auth.startswith("Bearer ") else ""
        if not token or len(token) > 4096 or "\x00" in token or _has_control_chars(token):
            return JsonResponse({"error": "unauthorized"}, status=401)
        account_id = _account_id_from_access_token(token)
        if account_id is None:
            return JsonResponse({"error": "unauthorized"}, status=401)

        data = _json_body(request)
        accept_terms = data.get("termsAccepted")
        accept_privacy = data.get("privacyAccepted")
        marketing_opt_in = data.get("marketingOptIn")
        if accept_terms is not None and not isinstance(accept_terms, bool):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if accept_privacy is not None and not isinstance(accept_privacy, bool):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if marketing_opt_in is not None and not isinstance(marketing_opt_in, bool):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        set_account_consents(
            account_id=int(account_id),
            terms_version=str(getattr(settings, "TERMS_VERSION", "")),
            privacy_version=str(getattr(settings, "PRIVACY_POLICY_VERSION", "")),
            accept_terms=bool(accept_terms) if accept_terms is not None else False,
            accept_privacy=bool(accept_privacy) if accept_privacy is not None else False,
            marketing_opt_in=marketing_opt_in,
        )
        consent = get_account_consents(int(account_id))
        response = JsonResponse({"consents": consent})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


def privacy_delete_view(request: HttpRequest) -> JsonResponse:
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    auth = request.headers.get("Authorization") or ""
    token = auth.removeprefix("Bearer ").strip() if auth.startswith("Bearer ") else ""
    if not token or len(token) > 4096 or "\x00" in token or _has_control_chars(token):
        return JsonResponse({"error": "unauthorized"}, status=401)
    account_id = _account_id_from_access_token(token)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    data = _json_body(request)
    password = str(data.get("password") or "")
    if not _is_valid_password(password):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    user = get_account_by_id(int(account_id))
    email = str(user.get("email") or "").strip()
    if not _is_valid_email(email):
        return JsonResponse({"error": "unauthorized"}, status=401)

    ok = authenticate_account(email=email, password=password)
    if ok is None:
        logger.warning("account_delete_denied account_id=%s email=%s ip=%s", int(account_id), email, _client_ip(request))
        return JsonResponse({"error": "invalid_credentials"}, status=401)

    logger.warning("account_delete_requested account_id=%s email=%s ip=%s", int(account_id), email, _client_ip(request))
    deleted = delete_account(account_id=int(account_id))
    response = JsonResponse({"ok": bool(deleted)})
    _no_store(response)
    _clear_refresh_cookie(response)
    logger.warning("account_deleted account_id=%s email=%s ip=%s ok=%s", int(account_id), email, _client_ip(request), bool(deleted))
    return response


def audit_logs_view(request: HttpRequest) -> JsonResponse:
    res = _account_id_from_bearer(request)
    if res is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    
    account_id, role = res
    if role != "super_admin":
        return JsonResponse({"error": "forbidden"}, status=403)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    limit_raw = request.GET.get("limit", "100")
    try:
        limit = min(500, max(1, int(limit_raw)))
    except ValueError:
        limit = 100

    logs = list_audit_logs(account_id, limit)
    return JsonResponse({"logs": logs})


@csrf_exempt
def admin_users_view(request: HttpRequest) -> JsonResponse:
    res = _account_id_from_bearer(request)
    if res is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    
    account_id, role = res
    if role != "super_admin":
        return JsonResponse({"error": "forbidden"}, status=403)

    if request.method == "GET":
        users = list_all_accounts()
        return JsonResponse({"users": users})

    if request.method == "POST":
        data = _json_body(request)
        email = str(data.get("email") or "").strip()
        password = str(data.get("password") or "")
        name = str(data.get("name") or "").strip()
        company = str(data.get("company") or "").strip()
        user_role = str(data.get("role") or "user")

        if not _is_valid_email(email) or not _is_valid_name(name):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if not _is_valid_password(password):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if user_role not in ("user", "super_admin"):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            new_id = create_account(
                email=email, 
                password=password, 
                name=name, 
                company=company or None,
                role=user_role
            )
            return JsonResponse({"id": new_id}, status=201)
        except ValueError as exc:
            if str(exc) == "email_exists":
                return JsonResponse({"error": "email_exists"}, status=409)
            return JsonResponse({"error": "server_error"}, status=500)

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def admin_user_detail_view(request: HttpRequest, target_id: int) -> JsonResponse:
    res = _account_id_from_bearer(request)
    if res is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    
    account_id, role = res
    if role != "super_admin":
        return JsonResponse({"error": "forbidden"}, status=403)

    if request.method == "DELETE":
        # Can't delete self
        if int(target_id) == account_id:
            return JsonResponse({"error": "cannot_delete_self"}, status=400)
        
        ok = delete_account(account_id=int(target_id))
        return JsonResponse({"ok": bool(ok)})

    if request.method == "PATCH":
        data = _json_body(request)
        new_role = data.get("role")
        if not new_role or new_role not in ("user", "super_admin"):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        
        ok = update_account_role(int(target_id), str(new_role))
        return JsonResponse({"ok": bool(ok)})

    return JsonResponse({"error": "method_not_allowed"}, status=405)



@csrf_exempt
def client_portal_access_view(request: HttpRequest, client_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if get_client_portal_context(account_id) is not None:
        return JsonResponse({"error": "forbidden"}, status=403)
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    password = str(_json_body(request).get("password") or "")
    if not _is_valid_password(password):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if not _is_strong_password(password):
        return JsonResponse({"error": "weak_password"}, status=400)

    try:
        access = create_or_reset_client_portal_account(
            supplier_account_id=account_id,
            client_id=int(client_id),
            password=password,
        )
    except ValueError as exc:
        code = str(exc)
        if code == "client_not_found":
            return JsonResponse({"error": code}, status=404)
        if code in {"client_inactive", "email_exists"}:
            return JsonResponse({"error": code}, status=409)
        logger.exception("client_portal_access_failed account_id=%s client_id=%s", account_id, client_id)
        return JsonResponse({"error": "portal_access_failed"}, status=500)

    status = 201 if access["action"] == "created" else 200
    response = JsonResponse(
        {
            "access": access,
            "loginPath": "/portal-b2b/login",
        },
        status=status,
    )
    _no_store(response)
    return response


@csrf_exempt
def clients_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        try:
            page = int(request.GET.get("page", "1"))
            page_size = int(request.GET.get("pageSize", "50"))
        except ValueError:
            return JsonResponse({"error": "invalid_pagination"}, status=400)

        query = str(request.GET.get("q") or "").strip()
        status = str(request.GET.get("status") or "").strip().lower()
        if (
            page < 1
            or page_size < 1
            or page_size > 100
            or len(query) > 120
            or status not in {"", "ativo", "inativo"}
        ):
            return JsonResponse({"error": "invalid_pagination"}, status=400)

        result = list_clients(
            account_id=int(account_id),
            page=page,
            page_size=page_size,
            query=query or None,
            status=status or None,
        )
        response = JsonResponse(result)
        _no_store(response)
        return response

    if request.method == "POST":
        data = _json_body(request)
        name = _normalize_person_name(str(data.get("name") or ""))
        email = str(data.get("email") or "").strip().lower()
        phone = _normalize_phone_br(str(data.get("phone") or ""))
        cpf_cnpj = _normalize_cpf_cnpj(str(data.get("cpfCnpj") or ""))
        client_type = _normalize_client_type(str(data.get("clientType") or ""))
        birth_date = str(data.get("birthDate") or "").strip()
        city = str(data.get("city") or "").strip()
        state = _normalize_state(str(data.get("state") or ""))
        cep = _normalize_cep(str(data.get("cep") or ""))
        address_street = str(data.get("addressStreet") or "").strip()
        address_number = str(data.get("addressNumber") or "").strip()
        address_complement = str(data.get("addressComplement") or "").strip()
        address_neighborhood = str(data.get("addressNeighborhood") or "").strip()
        social = str(data.get("social") or "").strip()
        preferences = data.get("preferences")
        status = str(data.get("status") or "ativo").strip()

        if preferences is None:
            preferences_text = str(data.get("preferencesText") or "").strip()
            preferences = {"text": preferences_text} if preferences_text else {}
        if not isinstance(preferences, dict):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        if client_type != "Pessoa física":
            birth_date = ""

        address = f"{address_street}, {address_number}"
        if address_complement:
            address = f"{address}, {address_complement}"
        address = f"{address} - {address_neighborhood}"
        address = f"{address} - {city}/{state} - CEP {cep}"

        if (
            not _is_valid_name(name)
            or not _is_valid_email(email)
            or not phone
            or not _is_valid_phone(phone)
            or not _is_valid_cpf_cnpj(cpf_cnpj)
            or not client_type
            or not _is_valid_city(city)
            or not _is_valid_state(state)
            or not _is_valid_cep(cep)
            or not _is_valid_address_street(address_street)
            or not _is_valid_address_number(address_number)
            or not _is_valid_address_complement(address_complement)
            or not _is_valid_address_neighborhood(address_neighborhood)
            or not _is_valid_social(social)
            or not _is_valid_client_status(status)
        ):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if client_type == "Pessoa física" and not _is_valid_cpf(cpf_cnpj):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if client_type != "Pessoa física" and not _is_valid_cnpj(cpf_cnpj):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if client_type == "Pessoa física" and not _is_valid_birth_date(birth_date):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            client = create_client(
                account_id=int(account_id),
                name=name,
                email=email,
                phone=phone or None,
                cpf_cnpj=cpf_cnpj or None,
                client_type=client_type or None,
                birth_date=birth_date or None,
                city=city or None,
                state=state or None,
                cep=cep or None,
                address_street=address_street or None,
                address_number=address_number or None,
                address_complement=address_complement or None,
                address_neighborhood=address_neighborhood or None,
                address=address or None,
                social=social or None,
                preferences=preferences,
                company=None,
                status=status,
            )
        except ValueError as exc:
            if str(exc) == "email_exists":
                return JsonResponse({"error": "email_exists"}, status=409)
            if str(exc) == "cpf_cnpj_exists":
                return JsonResponse({"error": "cpf_cnpj_exists"}, status=409)
            return JsonResponse({"error": "invalid_payload"}, status=400)

        response = JsonResponse({"client": client}, status=201)
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def client_options_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    response = JsonResponse({"options": list_client_options(account_id=int(account_id))})
    _no_store(response)
    return response


@csrf_exempt
def client_detail_view(request: HttpRequest, client_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        client = get_client(account_id=int(account_id), client_id=int(client_id))
        if client is None:
            return JsonResponse({"error": "not_found"}, status=404)
        response = JsonResponse({"client": client})
        _no_store(response)
        return response

    if request.method == "PUT":
        data = _json_body(request)
        name = _normalize_person_name(str(data.get("name") or ""))
        email = str(data.get("email") or "").strip().lower()
        phone = _normalize_phone_br(str(data.get("phone") or ""))
        cpf_cnpj = _normalize_cpf_cnpj(str(data.get("cpfCnpj") or ""))
        client_type = _normalize_client_type(str(data.get("clientType") or ""))
        birth_date = str(data.get("birthDate") or "").strip()
        city = str(data.get("city") or "").strip()
        state = _normalize_state(str(data.get("state") or ""))
        cep = _normalize_cep(str(data.get("cep") or ""))
        address_street = str(data.get("addressStreet") or "").strip()
        address_number = str(data.get("addressNumber") or "").strip()
        address_complement = str(data.get("addressComplement") or "").strip()
        address_neighborhood = str(data.get("addressNeighborhood") or "").strip()
        social = str(data.get("social") or "").strip()
        preferences = data.get("preferences")
        status = str(data.get("status") or "").strip()

        if preferences is None:
            preferences_text = str(data.get("preferencesText") or "").strip()
            preferences = {"text": preferences_text} if preferences_text else {}
        if not isinstance(preferences, dict):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        if client_type != "Pessoa física":
            birth_date = ""

        address = f"{address_street}, {address_number}"
        if address_complement:
            address = f"{address}, {address_complement}"
        address = f"{address} - {address_neighborhood}"
        address = f"{address} - {city}/{state} - CEP {cep}"

        if (
            not _is_valid_name(name)
            or not _is_valid_email(email)
            or not phone
            or not _is_valid_phone(phone)
            or not _is_valid_cpf_cnpj(cpf_cnpj)
            or not client_type
            or not _is_valid_city(city)
            or not _is_valid_state(state)
            or not _is_valid_cep(cep)
            or not _is_valid_address_street(address_street)
            or not _is_valid_address_number(address_number)
            or not _is_valid_address_complement(address_complement)
            or not _is_valid_address_neighborhood(address_neighborhood)
            or not _is_valid_social(social)
            or not _is_valid_client_status(status)
        ):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if client_type == "Pessoa física" and not _is_valid_cpf(cpf_cnpj):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if client_type != "Pessoa física" and not _is_valid_cnpj(cpf_cnpj):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if client_type == "Pessoa física" and not _is_valid_birth_date(birth_date):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            client = update_client(
                account_id=int(account_id),
                client_id=int(client_id),
                name=name,
                email=email,
                phone=phone or None,
                cpf_cnpj=cpf_cnpj or None,
                client_type=client_type or None,
                birth_date=birth_date or None,
                city=city or None,
                state=state or None,
                cep=cep or None,
                address_street=address_street or None,
                address_number=address_number or None,
                address_complement=address_complement or None,
                address_neighborhood=address_neighborhood or None,
                address=address or None,
                social=social or None,
                preferences=preferences,
                company=None,
                status=status,
            )
        except ValueError as exc:
            if str(exc) == "email_exists":
                return JsonResponse({"error": "email_exists"}, status=409)
            if str(exc) == "cpf_cnpj_exists":
                return JsonResponse({"error": "cpf_cnpj_exists"}, status=409)
            return JsonResponse({"error": "invalid_payload"}, status=400)

        if client is None:
            return JsonResponse({"error": "not_found"}, status=404)

        response = JsonResponse({"client": client})
        _no_store(response)
        return response

    if request.method == "DELETE":
        ok = delete_client(account_id=int(account_id), client_id=int(client_id))
        if not ok:
            return JsonResponse({"error": "not_found"}, status=404)
        response = JsonResponse({"ok": True})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def client_purchases_view(request: HttpRequest, client_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    client = get_client(account_id=int(account_id), client_id=int(client_id))
    if client is None:
        return JsonResponse({"error": "not_found"}, status=404)

    if request.method == "GET":
        purchases = list_client_purchases(account_id=int(account_id), client_id=int(client_id))
        response = JsonResponse({"purchases": purchases})
        _no_store(response)
        return response

    if request.method == "POST":
        data = _json_body(request)
        purchased_at = str(data.get("purchasedAt") or "").strip()
        amount_cents = data.get("amountCents")
        status = str(data.get("status") or "pago").strip().lower()
        payment_method_id = data.get("paymentMethodId")
        installments_count = data.get("installmentsCount")
        items = data.get("items")
        notes = str(data.get("notes") or "").strip()
        if purchased_at and (len(purchased_at) > 40 or "\x00" in purchased_at or _has_control_chars(purchased_at)):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if not isinstance(amount_cents, int) or amount_cents < 0 or amount_cents > 10_000_000_000:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if status not in ("pendente", "pago", "cancelado"):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if payment_method_id is not None:
            if not isinstance(payment_method_id, int) or payment_method_id <= 0:
                return JsonResponse({"error": "invalid_payload"}, status=400)
        if installments_count is None:
            installments_count = 1
        if not isinstance(installments_count, int) or installments_count < 1 or installments_count > 60:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if items is None:
            items = []
        if not isinstance(items, list) or len(items) > 100:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        for it in items:
            if not isinstance(it, dict):
                return JsonResponse({"error": "invalid_payload"}, status=400)
            product_id = it.get("productId")
            quantity = it.get("quantity")
            if not isinstance(product_id, int) or product_id <= 0:
                return JsonResponse({"error": "invalid_payload"}, status=400)
            if not isinstance(quantity, (int, float)) or isinstance(quantity, bool):
                return JsonResponse({"error": "invalid_payload"}, status=400)
            if quantity <= 0 or quantity > 999999999.999:
                return JsonResponse({"error": "invalid_payload"}, status=400)
        if notes and (len(notes) > 500 or "\x00" in notes or _has_control_chars(notes)):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            purchase = add_client_purchase(
                account_id=int(account_id),
                client_id=int(client_id),
                purchased_at=purchased_at or None,
                amount_cents=int(amount_cents),
                status=status,
                payment_method_id=int(payment_method_id) if payment_method_id is not None else None,
                installments_count=int(installments_count),
                items=items,
                notes=notes or None,
            )
        except ValueError:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        response = JsonResponse({"purchase": purchase}, status=201)
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def client_purchase_detail_view(request: HttpRequest, client_id: int, purchase_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "DELETE":
        ok = delete_client_purchase(
            account_id=int(account_id),
            client_id=int(client_id),
            purchase_id=int(purchase_id),
        )
        if not ok:
            return JsonResponse({"error": "not_found"}, status=404)
        response = JsonResponse({"ok": True})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def sales_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    q = str(request.GET.get("q") or "").strip()
    client_id_raw = str(request.GET.get("clientId") or "").strip()
    purchased_from = str(request.GET.get("from") or "").strip()
    purchased_to = str(request.GET.get("to") or "").strip()
    if q and (len(q) > 120 or "\x00" in q or _has_control_chars(q)):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    client_id = None
    if client_id_raw:
        try:
            client_id = int(client_id_raw)
        except ValueError:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if client_id <= 0:
            return JsonResponse({"error": "invalid_payload"}, status=400)

    def _valid_iso_dt(value: str) -> bool:
        if not value:
            return True
        if len(value) > 40 or "\x00" in value or _has_control_chars(value):
            return False
        try:
            datetime.fromisoformat(value.replace("Z", "+00:00"))
            return True
        except ValueError:
            return False

    if purchased_from and not _valid_iso_dt(purchased_from):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if purchased_to and not _valid_iso_dt(purchased_to):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    pagination = _pagination_params(request, default_page_size=50)
    if pagination is None:
        return JsonResponse({"error": "invalid_pagination"}, status=400)
    page, page_size = pagination
    status = str(request.GET.get("status") or "").strip().lower()
    if status not in {"", "pendente", "pago", "cancelado"}:
        return JsonResponse({"error": "invalid_payload"}, status=400)

    result = list_sales(
        account_id=int(account_id),
        q=q or None,
        client_id=int(client_id) if client_id is not None else None,
        purchased_from=purchased_from or None,
        purchased_to=purchased_to or None,
        page=page,
        page_size=page_size,
        status=status or None,
    )
    response = JsonResponse(result)
    _no_store(response)
    return response


@csrf_exempt
def dashboard_summary_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    cached_summary = get_dashboard_summary(account_id)
    if cached_summary is None:
        if acquire_dashboard_cache_lock(account_id):
            try:
                summary = get_dashboard_summary(account_id)
                if summary is None:
                    summary = dashboard_sales_summary(account_id=int(account_id))
                    set_dashboard_summary(account_id, summary)
            finally:
                release_dashboard_cache_lock(account_id)
        else:
            summary = wait_for_dashboard_summary(account_id)
            if summary is None:
                summary = dashboard_sales_summary(account_id=int(account_id))
                set_dashboard_summary(account_id, summary)
    else:
        summary = cached_summary

    response = JsonResponse({"summary": summary})
    _no_store(response)
    return response


PRODUCT_UNITS = (
    "un",
    "kg",
    "g",
    "l",
    "ml",
    "cx",
    "pct",
    "fd",
    "dz",
    "m",
    "cm",
)


def _is_valid_product_name(value: str) -> bool:
    if not value:
        return False
    if len(value) < 2 or len(value) > 160:
        return False
    if "\x00" in value or _has_control_chars(value):
        return False
    return True


def _is_valid_optional_short_text(value: str, *, max_len: int) -> bool:
    if not value:
        return True
    if len(value) > max_len:
        return False
    if "\x00" in value or _has_control_chars(value):
        return False
    return True


def _is_valid_product_description(value: str) -> bool:
    if not value:
        return True
    if len(value) > 2000:
        return False
    if "\x00" in value:
        return False
    return True


def _is_valid_product_sku(value: str) -> bool:
    if not value:
        return True
    if len(value) > 60:
        return False
    if "\x00" in value or _has_control_chars(value):
        return False
    return bool(re.match(r"^[A-Za-z0-9._\-]+$", value))


def _is_valid_product_barcode(value: str) -> bool:
    if not value:
        return True
    digits = re.sub(r"\D", "", value)
    if digits != value:
        return False
    return 6 <= len(digits) <= 32


def _is_valid_product_unit(value: str) -> bool:
    return value in PRODUCT_UNITS


def _is_valid_product_status(value: str) -> bool:
    return value in ("ativo", "inativo")


def _coerce_int_cents(value, *, field: str) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        if value < 0 or value > 10_000_000_000:
            return None
        return int(value)
    return None


def _coerce_decimal_qty(value) -> Decimal | None:
    if isinstance(value, bool):
        return None
    if value is None:
        return Decimal("0")
    if isinstance(value, (int, float)):
        try:
            d = Decimal(str(value))
        except (InvalidOperation, ValueError):
            return None
    elif isinstance(value, str):
        raw = value.strip().replace(",", ".")
        if not raw:
            return Decimal("0")
        if len(raw) > 24:
            return None
        try:
            d = Decimal(raw)
        except (InvalidOperation, ValueError):
            return None
    else:
        return None

    if d.is_nan() or d.is_infinite():
        return None
    if d < 0:
        return None
    if d > Decimal("999999999.999"):
        return None
    return d.quantize(Decimal("0.001"))


def _build_product_payload(data: dict) -> tuple[dict | None, str | None]:
    name = str(data.get("name") or "").strip()
    sku_raw = str(data.get("sku") or "").strip()
    barcode_raw = str(data.get("barcode") or "").strip()
    description = str(data.get("description") or "").strip()
    category = str(data.get("category") or "").strip()
    unit = str(data.get("unit") or "un").strip().lower()
    status = str(data.get("status") or "ativo").strip().lower()

    # New fields
    lot_number = str(data.get("lotNumber") or "").strip()
    expiration_date = str(data.get("expirationDate") or "").strip()
    origin = str(data.get("origin") or "").strip()
    technical_spec = str(data.get("technicalSpec") or "").strip()
    is_kit = bool(data.get("isKit", False))
    images = data.get("images")
    if not isinstance(images, list):
        images = []
    images = [str(img).strip() for img in images if img][:10] # limit to 10 images

    variations = data.get("variations")
    if not isinstance(variations, dict):
        variations = {}

    if not _is_valid_product_name(name):
        return None, "invalid_payload"
    if not _is_valid_product_sku(sku_raw):
        return None, "invalid_payload"
    if not _is_valid_product_barcode(barcode_raw):
        return None, "invalid_payload"
    if not _is_valid_product_description(description):
        return None, "invalid_payload"
    if not _is_valid_optional_short_text(category, max_len=80):
        return None, "invalid_payload"
    if not _is_valid_product_unit(unit):
        return None, "invalid_payload"
    if not _is_valid_product_status(status):
        return None, "invalid_payload"

    # New field validations
    if lot_number and (len(lot_number) > 60 or _has_control_chars(lot_number)):
        return None, "invalid_payload"
    if expiration_date and not _valid_iso_date(expiration_date):
        return None, "invalid_payload"
    if origin and (len(origin) > 160 or _has_control_chars(origin)):
        return None, "invalid_payload"
    if technical_spec and (len(technical_spec) > 10000 or "\x00" in technical_spec):
        return None, "invalid_payload"

    price_cents = _coerce_int_cents(data.get("priceCents"), field="priceCents")
    if price_cents is None:
        return None, "invalid_payload"
    cost_cents = _coerce_int_cents(data.get("costCents"), field="costCents")
    if cost_cents is None:
        return None, "invalid_payload"

    # RN-011: todo produto deve ter preço de venda e custo estimado.
    # Assumindo que "ter" significa ser maior que zero, ou pelo menos presente (já validado acima).
    # Se quiser forçar > 0:
    # if price_cents <= 0 or cost_cents <= 0:
    #     return None, "invalid_payload"

    promotional_price_cents = _coerce_int_cents(data.get("promotionalPriceCents"), field="promotionalPriceCents")
    if promotional_price_cents is None:
        promotional_price_cents = 0

    # RN-014: o preço promocional não pode ser maior que o preço normal.
    if promotional_price_cents > 0 and promotional_price_cents > price_cents:
        return None, "invalid_payload"

    weight_grams = data.get("weightGrams")
    if weight_grams is not None:
        try:
            weight_grams = int(weight_grams)
            if weight_grams < 0 or weight_grams > 1_000_000_000:
                return None, "invalid_payload"
        except (ValueError, TypeError):
            return None, "invalid_payload"
    else:
        weight_grams = 0

    stock_quantity = _coerce_decimal_qty(data.get("stockQuantity"))
    if stock_quantity is None:
        return None, "invalid_payload"
    stock_min = _coerce_decimal_qty(data.get("stockMin"))
    if stock_min is None:
        return None, "invalid_payload"

    return (
        {
            "name": name,
            "sku": sku_raw or None,
            "barcode": barcode_raw or None,
            "description": description or None,
            "category": category or None,
            "unit": unit,
            "price_cents": int(price_cents),
            "cost_cents": int(cost_cents),
            "stock_quantity": stock_quantity,
            "stock_min": stock_min,
            "status": status,
            "promotional_price_cents": int(promotional_price_cents),
            "weight_grams": int(weight_grams),
            "variations": variations,
            "lot_number": lot_number or None,
            "expiration_date": expiration_date or None,
            "origin": origin or None,
            "technical_spec": technical_spec or None,
            "images": images,
            "is_kit": is_kit,
        },
        None,
    )


@csrf_exempt
def products_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        pagination = _pagination_params(request)
        if pagination is None:
            return JsonResponse({"error": "invalid_pagination"}, status=400)
        page, page_size = pagination
        query = str(request.GET.get("q") or "").strip()
        status = str(request.GET.get("status") or "").strip().lower()
        category = str(request.GET.get("category") or "").strip()
        if len(query) > 120 or status not in {"", "ativo", "inativo"} or len(category) > 120:
            return JsonResponse({"error": "invalid_pagination"}, status=400)

        result = list_products(
            account_id=int(account_id),
            page=page,
            page_size=page_size,
            query=query or None,
            status=status or None,
            category=category or None,
        )
        response = JsonResponse(result)
        _no_store(response)
        return response

    if request.method == "POST":
        data = _json_body(request)
        payload, error = _build_product_payload(data)
        if error is not None or payload is None:
            return JsonResponse({"error": error or "invalid_payload"}, status=400)

        try:
            product = create_product(account_id=int(account_id), **payload)
        except ValueError as exc:
            code = str(exc)
            if code in ("sku_exists", "barcode_exists"):
                return JsonResponse({"error": code}, status=409)
            return JsonResponse({"error": "invalid_payload"}, status=400)

        response = JsonResponse({"product": product}, status=201)
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def product_options_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    response = JsonResponse({"options": list_product_options(account_id=int(account_id))})
    _no_store(response)
    return response


@csrf_exempt
def product_detail_view(request: HttpRequest, product_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        product = get_product(account_id=int(account_id), product_id=int(product_id))
        if product is None:
            return JsonResponse({"error": "not_found"}, status=404)
        response = JsonResponse({"product": product})
        _no_store(response)
        return response

    if request.method == "PUT":
        data = _json_body(request)
        payload, error = _build_product_payload(data)
        if error is not None or payload is None:
            return JsonResponse({"error": error or "invalid_payload"}, status=400)

        try:
            product = update_product(
                account_id=int(account_id),
                product_id=int(product_id),
                **payload,
            )
        except ValueError as exc:
            code = str(exc)
            if code in ("sku_exists", "barcode_exists"):
                return JsonResponse({"error": code}, status=409)
            return JsonResponse({"error": "invalid_payload"}, status=400)

        if product is None:
            return JsonResponse({"error": "not_found"}, status=404)

        response = JsonResponse({"product": product})
        _no_store(response)
        return response

    if request.method == "DELETE":
        ok = delete_product(account_id=int(account_id), product_id=int(product_id))
        if not ok:
            return JsonResponse({"error": "not_found"}, status=404)
        response = JsonResponse({"ok": True})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


def _is_valid_finance_category_name(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return False
    if len(raw) > 80:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


def _is_valid_finance_description(value: str) -> bool:
    raw = str(value or "").strip()
    if not raw:
        return True
    if len(raw) > 240:
        return False
    if "\x00" in raw or _has_control_chars(raw):
        return False
    return True


@csrf_exempt
def finance_categories_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        kind = str(request.GET.get("kind") or "").strip().lower()
        kind_filter = kind if kind in ("receita", "despesa") else None
        categories = list_finance_categories(account_id=int(account_id), kind=kind_filter)
        response = JsonResponse({"categories": categories})
        _no_store(response)
        return response

    if request.method == "POST":
        data = _json_body(request)
        name = str(data.get("name") or "").strip()
        kind = str(data.get("kind") or "ambos").strip().lower()

        if not _is_valid_finance_category_name(name):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if kind not in ("receita", "despesa", "ambos"):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            category = create_finance_category(account_id=int(account_id), name=name, kind=kind)
        except ValueError as exc:
            code = str(exc)
            if code == "category_exists":
                return JsonResponse({"error": "category_exists"}, status=409)
            return JsonResponse({"error": "invalid_payload"}, status=400)

        response = JsonResponse({"category": category}, status=201)
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def finance_category_detail_view(request: HttpRequest, category_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "DELETE":
        ok = delete_finance_category(account_id=int(account_id), category_id=int(category_id))
        if not ok:
            return JsonResponse({"error": "not_found"}, status=404)
        response = JsonResponse({"ok": True})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


def _parse_int_or_none(raw: object) -> int | None:
    try:
        value = int(raw)
    except Exception:
        return None
    return value


@csrf_exempt
def finance_transactions_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        date_from = str(request.GET.get("from") or "").strip()
        date_to = str(request.GET.get("to") or "").strip()
        t_type = str(request.GET.get("type") or "").strip().lower()
        status = str(request.GET.get("status") or "").strip().lower()
        category_id = _parse_int_or_none(request.GET.get("categoryId"))

        if date_from and not _valid_iso_date(date_from):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if date_to and not _valid_iso_date(date_to):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        transactions = list_finance_transactions(
            account_id=int(account_id),
            date_from=date_from or None,
            date_to=date_to or None,
            t_type=t_type if t_type in ("receita", "despesa") else None,
            category_id=category_id,
            status=status if status in ("pendente", "pago", "cancelado") else None,
        )
        response = JsonResponse({"transactions": transactions})
        _no_store(response)
        return response

    if request.method == "POST":
        data = _json_body(request)
        t_type = str(data.get("type") or "").strip().lower()
        status = str(data.get("status") or "pago").strip().lower()
        amount_cents = _parse_int_or_none(data.get("amountCents"))
        occurred_on = str(data.get("occurredOn") or "").strip()
        description = str(data.get("description") or "").strip()
        category_id = _parse_int_or_none(data.get("categoryId"))
        payment_method_id = _parse_int_or_none(data.get("paymentMethodId"))
        reconciled = bool(data.get("reconciled")) if isinstance(data.get("reconciled"), bool) else False

        if t_type not in ("receita", "despesa"):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if status not in ("pendente", "pago", "cancelado"):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if amount_cents is None:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if payment_method_id is not None and payment_method_id <= 0:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if occurred_on and not _valid_iso_date(occurred_on):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if not _is_valid_finance_description(description):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            transaction = create_finance_transaction(
                account_id=int(account_id),
                t_type=t_type,
                amount_cents=int(amount_cents),
                occurred_on=occurred_on or None,
                status=status,
                description=description or None,
                category_id=category_id,
                payment_method_id=payment_method_id,
                reconciled=reconciled,
            )
        except ValueError:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        response = JsonResponse({"transaction": transaction}, status=201)
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def finance_transaction_detail_view(request: HttpRequest, transaction_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "PUT":
        data = _json_body(request)
        t_type = str(data.get("type") or "").strip().lower()
        status = str(data.get("status") or "pago").strip().lower()
        amount_cents = _parse_int_or_none(data.get("amountCents"))
        occurred_on = str(data.get("occurredOn") or "").strip()
        description = str(data.get("description") or "").strip()
        category_id = _parse_int_or_none(data.get("categoryId"))
        payment_method_id = _parse_int_or_none(data.get("paymentMethodId"))
        reconciled = bool(data.get("reconciled")) if isinstance(data.get("reconciled"), bool) else False

        if t_type not in ("receita", "despesa"):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if status not in ("pendente", "pago", "cancelado"):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if amount_cents is None:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if not occurred_on or not _valid_iso_date(occurred_on):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if payment_method_id is not None and payment_method_id <= 0:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if not _is_valid_finance_description(description):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            updated = update_finance_transaction(
                account_id=int(account_id),
                transaction_id=int(transaction_id),
                t_type=t_type,
                amount_cents=int(amount_cents),
                occurred_on=occurred_on,
                status=status,
                description=description or None,
                category_id=category_id,
                payment_method_id=payment_method_id,
                reconciled=reconciled,
            )
        except ValueError:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        if updated is None:
            return JsonResponse({"error": "not_found"}, status=404)

        response = JsonResponse({"transaction": updated})
        _no_store(response)
        return response

    if request.method == "DELETE":
        ok = delete_finance_transaction(account_id=int(account_id), transaction_id=int(transaction_id))
        if not ok:
            return JsonResponse({"error": "not_found"}, status=404)
        response = JsonResponse({"ok": True})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


def finance_summary_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    date_from = str(request.GET.get("from") or "").strip()
    date_to = str(request.GET.get("to") or "").strip()
    if date_from and not _valid_iso_date(date_from):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if date_to and not _valid_iso_date(date_to):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    summary = finance_summary(
        account_id=int(account_id),
        date_from=date_from or None,
        date_to=date_to or None,
    )
    response = JsonResponse({"summary": summary})
    _no_store(response)
    return response


@csrf_exempt
def finance_payment_methods_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        only_active = str(request.GET.get("onlyActive") or "true").strip().lower() != "false"
        methods = list_payment_methods(account_id=int(account_id), only_active=only_active)
        response = JsonResponse({"paymentMethods": methods})
        _no_store(response)
        return response

    if request.method == "POST":
        data = _json_body(request)
        name = str(data.get("name") or "").strip()
        kind = str(data.get("kind") or "outro").strip().lower()
        if not name or len(name) > 60 or "\x00" in name or _has_control_chars(name):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        try:
            method = create_payment_method(account_id=int(account_id), name=name, kind=kind)
        except ValueError as exc:
            code = str(exc)
            if code == "payment_method_exists":
                return JsonResponse({"error": "payment_method_exists"}, status=409)
            return JsonResponse({"error": "invalid_payload"}, status=400)
        response = JsonResponse({"paymentMethod": method}, status=201)
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def finance_payment_method_detail_view(request: HttpRequest, method_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "PUT":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    data = _json_body(request)
    is_active = data.get("isActive")
    if not isinstance(is_active, bool):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    updated = set_payment_method_active(
        account_id=int(account_id), method_id=int(method_id), is_active=bool(is_active)
    )
    if updated is None:
        return JsonResponse({"error": "not_found"}, status=404)
    response = JsonResponse({"paymentMethod": updated})
    _no_store(response)
    return response


@csrf_exempt
def finance_receivables_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    due_from = str(request.GET.get("from") or "").strip()
    due_to = str(request.GET.get("to") or "").strip()
    status = str(request.GET.get("status") or "").strip().lower()
    overdue_only = str(request.GET.get("overdueOnly") or "").strip().lower() in ("1", "true", "yes", "y", "on")

    if due_from and not _valid_iso_date(due_from):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if due_to and not _valid_iso_date(due_to):
        return JsonResponse({"error": "invalid_payload"}, status=400)

    rows = list_receivables(
        account_id=int(account_id),
        due_from=due_from or None,
        due_to=due_to or None,
        status=status if status in ("aberto", "pago", "cancelado") else None,
        overdue_only=bool(overdue_only),
    )
    response = JsonResponse({"receivables": rows})
    _no_store(response)
    return response


@csrf_exempt
def finance_receivable_pay_view(request: HttpRequest, receivable_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    data = _json_body(request)
    paid_on = str(data.get("paidOn") or "").strip()
    payment_method_id = _parse_int_or_none(data.get("paymentMethodId"))
    if paid_on and not _valid_iso_date(paid_on):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if payment_method_id is not None and payment_method_id <= 0:
        return JsonResponse({"error": "invalid_payload"}, status=400)

    updated = pay_receivable(
        account_id=int(account_id),
        receivable_id=int(receivable_id),
        paid_on=paid_on or None,
        payment_method_id=payment_method_id,
    )
    if updated is None:
        return JsonResponse({"error": "not_found"}, status=404)
    response = JsonResponse({"receivable": updated})
    _no_store(response)
    return response


@csrf_exempt
def finance_payables_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        due_from = str(request.GET.get("from") or "").strip()
        due_to = str(request.GET.get("to") or "").strip()
        status = str(request.GET.get("status") or "").strip().lower()
        if due_from and not _valid_iso_date(due_from):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if due_to and not _valid_iso_date(due_to):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        rows = list_payables(
            account_id=int(account_id),
            due_from=due_from or None,
            due_to=due_to or None,
            status=status if status in ("aberto", "pago", "cancelado") else None,
        )
        response = JsonResponse({"payables": rows})
        _no_store(response)
        return response

    if request.method == "POST":
        data = _json_body(request)
        amount_cents = _parse_int_or_none(data.get("amountCents"))
        due_on = str(data.get("dueOn") or "").strip()
        status = str(data.get("status") or "aberto").strip().lower()
        description = str(data.get("description") or "").strip()
        category_id = _parse_int_or_none(data.get("categoryId"))
        payment_method_id = _parse_int_or_none(data.get("paymentMethodId"))
        if amount_cents is None or amount_cents <= 0:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if due_on and not _valid_iso_date(due_on):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if status not in ("aberto", "pago", "cancelado"):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if description and not _is_valid_finance_description(description):
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if category_id is not None and category_id <= 0:
            return JsonResponse({"error": "invalid_payload"}, status=400)
        if payment_method_id is not None and payment_method_id <= 0:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            payable = create_payable(
                account_id=int(account_id),
                amount_cents=int(amount_cents),
                due_on=due_on or None,
                status=status,
                description=description or None,
                category_id=category_id,
                payment_method_id=payment_method_id,
            )
        except ValueError:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        response = JsonResponse({"payable": payable}, status=201)
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def finance_payable_pay_view(request: HttpRequest, payable_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    data = _json_body(request)
    paid_on = str(data.get("paidOn") or "").strip()
    payment_method_id = _parse_int_or_none(data.get("paymentMethodId"))
    if paid_on and not _valid_iso_date(paid_on):
        return JsonResponse({"error": "invalid_payload"}, status=400)
    if payment_method_id is not None and payment_method_id <= 0:
        return JsonResponse({"error": "invalid_payload"}, status=400)

    updated = pay_payable(
        account_id=int(account_id),
        payable_id=int(payable_id),
        paid_on=paid_on or None,
        payment_method_id=payment_method_id,
    )
    if updated is None:
        return JsonResponse({"error": "not_found"}, status=404)
    response = JsonResponse({"payable": updated})
    _no_store(response)
    return response


@csrf_exempt
def inventory_movements_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "POST":
        data = _json_body(request)

        type_mapping = {
            "entry": "entrada",
            "exit": "saida_venda",
            "entrada": "entrada",
            "saida_venda": "saida_venda",
            "ajuste_manual": "ajuste_manual",
            "perda": "perda",
            "devolucao": "devolucao",
        }

        movement_type = type_mapping.get(str(data.get("type") or ""))
        if not movement_type:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        product_id = data.get("productId")
        if not isinstance(product_id, int) or product_id <= 0:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        quantity = data.get("quantity")
        if quantity is None:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            qty = Decimal(str(quantity))
        except (InvalidOperation, ValueError):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        batch_id = data.get("batchId")
        reason = str(data.get("reason") or "").strip() or None

        try:
            register_movement(
                account_id=int(account_id),
                product_id=int(product_id),
                type=movement_type,
                quantity=qty,
                batch_id=int(batch_id) if batch_id is not None else None,
                reason=reason,
                user_id=int(account_id),
            )
        except Exception:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        return JsonResponse({"ok": True}, status=201)

    if request.method == "GET":
        movement_type = str(request.GET.get("type") or "").strip() or None
        product_id_raw = request.GET.get("productId")
        product_id = None
        if product_id_raw:
            try:
                product_id = int(product_id_raw)
            except ValueError:
                return JsonResponse({"error": "invalid_payload"}, status=400)

        movements = get_movements(int(account_id), movement_type, product_id)
        response = JsonResponse({"movements": movements})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def inventory_stock_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    include_inactive = str(request.GET.get("includeInactive") or "true").strip().lower() == "true"
    pagination = _pagination_params(request)
    if pagination is None:
        return JsonResponse({"error": "invalid_pagination"}, status=400)
    page, page_size = pagination
    query = str(request.GET.get("q") or "").strip()
    if len(query) > 120:
        return JsonResponse({"error": "invalid_pagination"}, status=400)

    result = get_stock_summary(
        int(account_id),
        include_inactive,
        page=page,
        page_size=page_size,
        query=query or None,
    )
    response = JsonResponse(result)
    _no_store(response)
    return response


@csrf_exempt
def inventory_alerts_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    alerts = get_inventory_alerts(int(account_id), expiration_window_days=30)
    response = JsonResponse({"alerts": alerts, "expiryWindowDays": 30})
    _no_store(response)
    return response


@csrf_exempt
def loss_reasons_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "POST":
        data = _json_body(request)
        name = str(data.get("name") or "").strip()
        description = str(data.get("description") or "").strip() or None

        if not name or len(name) > 100 or "\x00" in name or _has_control_chars(name):
            return JsonResponse({"error": "invalid_payload"}, status=400)

        try:
            reason = create_loss_reason(int(account_id), name, description)
        except Exception:
            return JsonResponse({"error": "invalid_payload"}, status=400)

        response = JsonResponse({"reason": reason}, status=201)
        _no_store(response)
        return response

    if request.method == "GET":
        only_active = str(request.GET.get("onlyActive") or "true").strip().lower() == "true"
        reasons = list_loss_reasons(int(account_id), only_active)
        response = JsonResponse({"reasons": reasons})
        _no_store(response)
        return response

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def loss_reason_detail_view(request: HttpRequest, reason_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "DELETE":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    ok = delete_loss_reason(int(account_id), int(reason_id))
    if not ok:
        return JsonResponse({"error": "not_found"}, status=404)
    response = JsonResponse({"ok": True})
    _no_store(response)
    return response


@csrf_exempt
def product_batches_view(request: HttpRequest, product_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method != "GET":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    batches = get_batches_fefo(int(account_id), int(product_id))
    response = JsonResponse({"batches": batches})
    _no_store(response)
    return response


def openapi_schema_view(_: HttpRequest) -> JsonResponse:
    schema = {
        "openapi": "3.0.3",
        "info": {
            "title": "Nexa API",
            "version": "1.0.0",
        },
        "servers": [{"url": "/"}],
        "tags": [
            {"name": "Health"},
            {"name": "Auth"},
            {"name": "Privacy"},
            {"name": "Clients"},
            {"name": "Purchases"},
            {"name": "Products"},
            {"name": "Sales"},
            {"name": "Dashboard"},
        ],
        "components": {
            "securitySchemes": {
                "bearerAuth": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}
            },
            "schemas": {
                "ErrorResponse": {
                    "type": "object",
                    "properties": {"error": {"type": "string"}},
                    "required": ["error"],
                    "additionalProperties": True,
                },
                "RateLimitError": {
                    "type": "object",
                    "properties": {
                        "error": {"type": "string", "enum": ["too_many_attempts"]},
                        "retryAfterSeconds": {"type": "integer", "minimum": 0},
                    },
                    "required": ["error", "retryAfterSeconds"],
                    "additionalProperties": False,
                },
                "OkResponse": {
                    "type": "object",
                    "properties": {"ok": {"type": "boolean"}},
                    "required": ["ok"],
                    "additionalProperties": False,
                },
                "User": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "email": {"type": "string"},
                        "name": {"type": "string"},
                        "company": {"type": ["string", "null"]},
                    },
                    "required": ["id", "email", "name"],
                    "additionalProperties": True,
                },
                "AuthResponse": {
                    "type": "object",
                    "properties": {
                        "accessToken": {"type": "string"},
                        "user": {"$ref": "#/components/schemas/User"},
                    },
                    "required": ["accessToken", "user"],
                    "additionalProperties": False,
                },
                "MeResponse": {
                    "type": "object",
                    "properties": {"user": {"$ref": "#/components/schemas/User"}},
                    "required": ["user"],
                    "additionalProperties": False,
                },
                "RegisterRequest": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "string"},
                        "email": {"type": "string"},
                        "password": {"type": "string"},
                        "company": {"type": "string"},
                        "termsAccepted": {"type": "boolean"},
                        "privacyAccepted": {"type": "boolean"},
                    },
                    "required": ["name", "email", "password", "termsAccepted", "privacyAccepted"],
                    "additionalProperties": False,
                },
                "LoginRequest": {
                    "type": "object",
                    "properties": {
                        "email": {"type": "string"},
                        "password": {"type": "string"},
                    },
                    "required": ["email", "password"],
                    "additionalProperties": False,
                },
                "Consent": {
                    "type": "object",
                    "properties": {
                        "termsVersion": {"type": "string"},
                        "termsAcceptedAt": {"type": ["string", "null"], "format": "date-time"},
                        "privacyVersion": {"type": "string"},
                        "privacyAcceptedAt": {"type": ["string", "null"], "format": "date-time"},
                        "marketingOptIn": {"type": "boolean"},
                        "marketingOptInAt": {"type": ["string", "null"], "format": "date-time"},
                    },
                    "required": [
                        "termsVersion",
                        "termsAcceptedAt",
                        "privacyVersion",
                        "privacyAcceptedAt",
                        "marketingOptIn",
                        "marketingOptInAt",
                    ],
                    "additionalProperties": True,
                },
                "ConsentResponse": {
                    "type": "object",
                    "properties": {"consents": {"$ref": "#/components/schemas/Consent"}},
                    "required": ["consents"],
                    "additionalProperties": False,
                },
                "ConsentUpdateRequest": {
                    "type": "object",
                    "properties": {
                        "termsAccepted": {"type": "boolean"},
                        "privacyAccepted": {"type": "boolean"},
                        "marketingOptIn": {"type": "boolean"},
                    },
                    "additionalProperties": False,
                },
                "DeleteAccountRequest": {
                    "type": "object",
                    "properties": {"password": {"type": "string"}},
                    "required": ["password"],
                    "additionalProperties": False,
                },
                "Purchase": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "purchasedAt": {"type": "string", "format": "date-time"},
                        "amountCents": {"type": "integer", "minimum": 0},
                        "notes": {"type": ["string", "null"]},
                    },
                    "required": ["id", "purchasedAt", "amountCents", "notes"],
                    "additionalProperties": True,
                },
                "Sale": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "clientId": {"type": "integer"},
                        "clientName": {"type": "string"},
                        "clientEmail": {"type": "string"},
                        "purchasedAt": {"type": ["string", "null"], "format": "date-time"},
                        "amountCents": {"type": "integer", "minimum": 0},
                        "notes": {"type": ["string", "null"]},
                    },
                    "required": ["id", "clientId", "clientName", "clientEmail", "purchasedAt", "amountCents", "notes"],
                    "additionalProperties": False,
                },
                "Client": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "name": {"type": "string"},
                        "email": {"type": "string"},
                        "phone": {"type": ["string", "null"]},
                        "cpfCnpj": {"type": ["string", "null"]},
                        "clientType": {"type": ["string", "null"]},
                        "birthDate": {"type": ["string", "null"], "format": "date"},
                        "city": {"type": ["string", "null"]},
                        "state": {"type": ["string", "null"]},
                        "cep": {"type": ["string", "null"]},
                        "addressStreet": {"type": ["string", "null"]},
                        "addressNumber": {"type": ["string", "null"]},
                        "addressComplement": {"type": ["string", "null"]},
                        "addressNeighborhood": {"type": ["string", "null"]},
                        "address": {"type": ["string", "null"]},
                        "social": {"type": ["string", "null"]},
                        "preferences": {"type": "object", "additionalProperties": True},
                        "company": {"type": ["string", "null"]},
                        "status": {"type": "string"},
                        "lastContactAt": {"type": ["string", "null"], "format": "date-time"},
                        "totalSpendCents": {"type": "integer"},
                        "purchasesCount": {"type": "integer"},
                        "avgTicketCents": {"type": "integer"},
                        "recurrenceDays": {"type": "integer"},
                        "lastPurchaseAt": {"type": ["string", "null"], "format": "date-time"},
                    },
                    "required": ["id", "name", "email", "status"],
                    "additionalProperties": True,
                },
                "ClientsResponse": {
                    "type": "object",
                    "properties": {
                        "clients": {"type": "array", "items": {"$ref": "#/components/schemas/Client"}}
                    },
                    "required": ["clients"],
                    "additionalProperties": False,
                },
                "Product": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "name": {"type": "string"},
                        "sku": {"type": ["string", "null"]},
                        "barcode": {"type": ["string", "null"]},
                        "description": {"type": ["string", "null"]},
                        "category": {"type": ["string", "null"]},
                        "unit": {"type": "string"},
                        "priceCents": {"type": "integer"},
                        "costCents": {"type": "integer"},
                        "marginCents": {"type": "integer"},
                        "marginPercentage": {"type": "number"},
                        "stockQuantity": {"type": "number"},
                        "stockMin": {"type": "number"},
                        "status": {"type": "string"},
                        "promotionalPriceCents": {"type": "integer"},
                        "weightGrams": {"type": "integer"},
                        "variations": {"type": "object"},
                        "lotNumber": {"type": ["string", "null"]},
                        "expirationDate": {"type": ["string", "null"], "format": "date"},
                        "origin": {"type": ["string", "null"]},
                        "technicalSpec": {"type": ["string", "null"]},
                        "images": {"type": "array", "items": {"type": "string"}},
                        "isKit": {"type": "boolean"},
                        "createdAt": {"type": ["string", "null"], "format": "date-time"},
                        "updatedAt": {"type": ["string", "null"], "format": "date-time"},
                    },
                    "required": ["id", "name", "unit", "priceCents", "costCents", "status"],
                    "additionalProperties": True,
                },
                "ProductsResponse": {
                    "type": "object",
                    "properties": {
                        "products": {"type": "array", "items": {"$ref": "#/components/schemas/Product"}}
                    },
                    "required": ["products"],
                    "additionalProperties": False,
                },
                "ProductResponse": {
                    "type": "object",
                    "properties": {"product": {"$ref": "#/components/schemas/Product"}},
                    "required": ["product"],
                    "additionalProperties": False,
                },
                "ProductUpsertRequest": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "string"},
                        "sku": {"type": "string"},
                        "barcode": {"type": "string"},
                        "description": {"type": "string"},
                        "category": {"type": "string"},
                        "unit": {"type": "string"},
                        "priceCents": {"type": "integer"},
                        "costCents": {"type": "integer"},
                        "stockQuantity": {"type": "number"},
                        "stockMin": {"type": "number"},
                        "status": {"type": "string"},
                        "promotionalPriceCents": {"type": "integer"},
                        "weightGrams": {"type": "integer"},
                        "lotNumber": {"type": "string"},
                        "expirationDate": {"type": "string", "format": "date"},
                        "origin": {"type": "string"},
                        "technicalSpec": {"type": "string"},
                        "isKit": {"type": "boolean"},
                    },
                    "required": ["name", "unit", "priceCents", "costCents", "status"],
                    "additionalProperties": False,
                },
                "ClientResponse": {
                    "type": "object",
                    "properties": {"client": {"$ref": "#/components/schemas/Client"}},
                    "required": ["client"],
                    "additionalProperties": False,
                },
                "ClientUpsertRequest": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "string"},
                        "email": {"type": "string"},
                        "phone": {"type": "string"},
                        "cpfCnpj": {"type": "string"},
                        "clientType": {"type": "string"},
                        "birthDate": {"type": "string"},
                        "city": {"type": "string"},
                        "state": {"type": "string"},
                        "cep": {"type": "string"},
                        "addressStreet": {"type": "string"},
                        "addressNumber": {"type": "string"},
                        "addressComplement": {"type": "string"},
                        "addressNeighborhood": {"type": "string"},
                        "social": {"type": "string"},
                        "preferences": {"type": "object", "additionalProperties": True},
                        "preferencesText": {"type": "string"},
                        "status": {"type": "string"},
                    },
                    "required": ["name", "email", "phone", "cpfCnpj", "clientType", "city", "state", "cep"],
                    "additionalProperties": False,
                },
                "PurchasesResponse": {
                    "type": "object",
                    "properties": {
                        "purchases": {"type": "array", "items": {"$ref": "#/components/schemas/Purchase"}}
                    },
                    "required": ["purchases"],
                    "additionalProperties": False,
                },
                "SalesResponse": {
                    "type": "object",
                    "properties": {"sales": {"type": "array", "items": {"$ref": "#/components/schemas/Sale"}}},
                    "required": ["sales"],
                    "additionalProperties": False,
                },
                "DashboardSeriesPoint": {
                    "type": "object",
                    "properties": {
                        "month": {"type": "string"},
                        "revenueCents": {"type": "integer", "minimum": 0},
                    },
                    "required": ["month", "revenueCents"],
                    "additionalProperties": False,
                },
                "DashboardRecentSale": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "integer"},
                        "clientId": {"type": "integer"},
                        "clientName": {"type": "string"},
                        "purchasedAt": {"type": ["string", "null"], "format": "date-time"},
                        "amountCents": {"type": "integer", "minimum": 0},
                        "notes": {"type": ["string", "null"]},
                    },
                    "required": ["id", "clientId", "clientName", "purchasedAt", "amountCents", "notes"],
                    "additionalProperties": False,
                },
                "DashboardSummary": {
                    "type": "object",
                    "properties": {
                        "clientsTotal": {"type": "integer", "minimum": 0},
                        "revenueMonthCents": {"type": "integer", "minimum": 0},
                        "salesMonthCount": {"type": "integer", "minimum": 0},
                        "avgTicketMonthCents": {"type": "integer", "minimum": 0},
                        "series": {"type": "array", "items": {"$ref": "#/components/schemas/DashboardSeriesPoint"}},
                        "recentSales": {
                            "type": "array",
                            "items": {"$ref": "#/components/schemas/DashboardRecentSale"},
                        },
                    },
                    "required": [
                        "clientsTotal",
                        "revenueMonthCents",
                        "salesMonthCount",
                        "avgTicketMonthCents",
                        "series",
                        "recentSales",
                    ],
                    "additionalProperties": False,
                },
                "DashboardSummaryResponse": {
                    "type": "object",
                    "properties": {"summary": {"$ref": "#/components/schemas/DashboardSummary"}},
                    "required": ["summary"],
                    "additionalProperties": False,
                },
                "PurchaseCreateRequest": {
                    "type": "object",
                    "properties": {
                        "purchasedAt": {"type": "string"},
                        "amountCents": {"type": "integer", "minimum": 0, "maximum": 10000000000},
                        "notes": {"type": "string"},
                    },
                    "required": ["amountCents"],
                    "additionalProperties": False,
                },
                "PurchaseResponse": {
                    "type": "object",
                    "properties": {"purchase": {"$ref": "#/components/schemas/Purchase"}},
                    "required": ["purchase"],
                    "additionalProperties": False,
                },
            },
        },
        "paths": {
            "/api/health": {
                "get": {
                    "tags": ["Health"],
                    "summary": "Health check",
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {
                                    "schema": {"$ref": "#/components/schemas/OkResponse"},
                                    "example": {"ok": True},
                                }
                            },
                        }
                    },
                }
            },
            "/api/auth/register": {
                "post": {
                    "tags": ["Auth"],
                    "summary": "Register",
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {"schema": {"$ref": "#/components/schemas/RegisterRequest"}}
                        },
                    },
                    "responses": {
                        "200": {
                            "description": "Registered",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/AuthResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "403": {
                            "description": "Forbidden (Origin)",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "409": {
                            "description": "Conflict (email exists)",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
            "/api/auth/login": {
                "post": {
                    "tags": ["Auth"],
                    "summary": "Login",
                    "requestBody": {
                        "required": True,
                        "content": {"application/json": {"schema": {"$ref": "#/components/schemas/LoginRequest"}}},
                    },
                    "responses": {
                        "200": {
                            "description": "Logged in",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/AuthResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Invalid credentials",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "403": {
                            "description": "Forbidden (Origin)",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "429": {
                            "description": "Too many attempts",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/RateLimitError"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
            "/api/auth/refresh": {
                "post": {
                    "tags": ["Auth"],
                    "summary": "Refresh access token (uses nexa_refresh cookie)",
                    "responses": {
                        "200": {
                            "description": "Refreshed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/AuthResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized (missing/invalid refresh cookie)",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "403": {
                            "description": "Forbidden (Origin)",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
            "/api/auth/logout": {
                "post": {
                    "tags": ["Auth"],
                    "summary": "Logout (clears refresh cookie)",
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OkResponse"}}},
                        },
                        "403": {
                            "description": "Forbidden (Origin)",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
            "/api/auth/me": {
                "get": {
                    "tags": ["Auth"],
                    "summary": "Get current user",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/MeResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
            "/api/privacy/consents": {
                "get": {
                    "tags": ["Privacy"],
                    "summary": "Get consent status",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ConsentResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "post": {
                    "tags": ["Privacy"],
                    "summary": "Update consents",
                    "security": [{"bearerAuth": []}],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {"$ref": "#/components/schemas/ConsentUpdateRequest"}
                            }
                        },
                    },
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ConsentResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
            },
            "/api/privacy/delete": {
                "post": {
                    "tags": ["Privacy"],
                    "summary": "Delete account",
                    "security": [{"bearerAuth": []}],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {"schema": {"$ref": "#/components/schemas/DeleteAccountRequest"}}
                        },
                    },
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OkResponse"}}},
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized/invalid credentials",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
            "/api/products": {
                "get": {
                    "tags": ["Products"],
                    "summary": "List products",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ProductsResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "post": {
                    "tags": ["Products"],
                    "summary": "Create product",
                    "security": [{"bearerAuth": []}],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {"$ref": "#/components/schemas/ProductUpsertRequest"}
                            }
                        },
                    },
                    "responses": {
                        "201": {
                            "description": "Created",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ProductResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "409": {
                            "description": "SKU or Barcode exists",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
            },
            "/api/products/{id}": {
                "parameters": [{"name": "id", "in": "path", "required": True, "schema": {"type": "integer"}}],
                "get": {
                    "tags": ["Products"],
                    "summary": "Get product",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ProductResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "put": {
                    "tags": ["Products"],
                    "summary": "Update product",
                    "security": [{"bearerAuth": []}],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {"$ref": "#/components/schemas/ProductUpsertRequest"}
                            }
                        },
                    },
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ProductResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "409": {
                            "description": "SKU or Barcode exists",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "delete": {
                    "tags": ["Products"],
                    "summary": "Delete product",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OkResponse"}}},
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
            },
            "/api/clients": {
                "get": {
                    "tags": ["Clients"],
                    "summary": "List clients",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ClientsResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "post": {
                    "tags": ["Clients"],
                    "summary": "Create client",
                    "security": [{"bearerAuth": []}],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {"$ref": "#/components/schemas/ClientUpsertRequest"}
                            }
                        },
                    },
                    "responses": {
                        "201": {
                            "description": "Created",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ClientResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "409": {
                            "description": "Conflict",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
            },
            "/api/clients/{clientId}": {
                "parameters": [
                    {"name": "clientId", "in": "path", "required": True, "schema": {"type": "integer"}}
                ],
                "get": {
                    "tags": ["Clients"],
                    "summary": "Get client",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ClientResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "put": {
                    "tags": ["Clients"],
                    "summary": "Update client (full replace)",
                    "security": [{"bearerAuth": []}],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {"$ref": "#/components/schemas/ClientUpsertRequest"}
                            }
                        },
                    },
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ClientResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "409": {
                            "description": "Conflict",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "delete": {
                    "tags": ["Clients"],
                    "summary": "Delete client",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OkResponse"}}},
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
            },
            "/api/clients/{clientId}/purchases": {
                "parameters": [
                    {"name": "clientId", "in": "path", "required": True, "schema": {"type": "integer"}}
                ],
                "get": {
                    "tags": ["Purchases"],
                    "summary": "List purchases",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {
                                    "schema": {"$ref": "#/components/schemas/PurchasesResponse"}
                                }
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
                "post": {
                    "tags": ["Purchases"],
                    "summary": "Create purchase",
                    "security": [{"bearerAuth": []}],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {"$ref": "#/components/schemas/PurchaseCreateRequest"}
                            }
                        },
                    },
                    "responses": {
                        "201": {
                            "description": "Created",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/PurchaseResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
            },
            "/api/clients/{clientId}/purchases/{purchaseId}": {
                "parameters": [
                    {"name": "clientId", "in": "path", "required": True, "schema": {"type": "integer"}},
                    {"name": "purchaseId", "in": "path", "required": True, "schema": {"type": "integer"}},
                ],
                "delete": {
                    "tags": ["Purchases"],
                    "summary": "Delete purchase",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {"application/json": {"schema": {"$ref": "#/components/schemas/OkResponse"}}},
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "404": {
                            "description": "Not found",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                },
            },
            "/api/sales": {
                "get": {
                    "tags": ["Sales"],
                    "summary": "List sales",
                    "security": [{"bearerAuth": []}],
                    "parameters": [
                        {"name": "q", "in": "query", "required": False, "schema": {"type": "string"}},
                        {"name": "clientId", "in": "query", "required": False, "schema": {"type": "integer"}},
                        {"name": "from", "in": "query", "required": False, "schema": {"type": "string"}},
                        {"name": "to", "in": "query", "required": False, "schema": {"type": "string"}},
                        {"name": "limit", "in": "query", "required": False, "schema": {"type": "integer"}},
                        {"name": "offset", "in": "query", "required": False, "schema": {"type": "integer"}},
                    ],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/SalesResponse"}}
                            },
                        },
                        "400": {
                            "description": "Invalid payload",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
            "/api/dashboard/summary": {
                "get": {
                    "tags": ["Dashboard"],
                    "summary": "Dashboard summary",
                    "security": [{"bearerAuth": []}],
                    "responses": {
                        "200": {
                            "description": "OK",
                            "content": {
                                "application/json": {
                                    "schema": {"$ref": "#/components/schemas/DashboardSummaryResponse"}
                                }
                            },
                        },
                        "401": {
                            "description": "Unauthorized",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "503": {
                            "description": "Service unavailable",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                        "405": {
                            "description": "Method not allowed",
                            "content": {
                                "application/json": {"schema": {"$ref": "#/components/schemas/ErrorResponse"}}
                            },
                        },
                    },
                }
            },
        },
    }
    return JsonResponse(schema)


def swagger_ui_view(request: HttpRequest) -> HttpResponse:
    scheme = "https" if request.is_secure() else "http"
    host = request.get_host()
    schema_url = f"{scheme}://{host}/api/schema"
    nonce = secrets.token_urlsafe(16)
    html = f"""<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Nexa API Docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script nonce="{nonce}">
      window.onload = () => {{
        const ui = SwaggerUIBundle({{
          url: {json.dumps(schema_url)},
          dom_id: '#swagger-ui',
          deepLinking: true,
          presets: [SwaggerUIBundle.presets.apis],
          layout: "BaseLayout",
          withCredentials: true,
          requestInterceptor: (req) => {{
            req.credentials = 'include';
            return req;
          }},
        }});
        window.ui = ui;
      }};
    </script>
  </body>
</html>
"""
    response = HttpResponse(html, content_type="text/html; charset=utf-8")
    allowed_origins = list(getattr(settings, "CORS_ALLOWED_ORIGINS", []) or [])
    connect_src = ["'self'", "https://unpkg.com"] + allowed_origins
    csp = (
        "default-src 'self'; "
        "base-uri 'self'; "
        "frame-ancestors 'none'; "
        "object-src 'none'; "
        "img-src 'self' data: blob: https://unpkg.com; "
        f"script-src 'self' https://unpkg.com 'nonce-{nonce}'; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com; "
        "font-src 'self' https://fonts.gstatic.com https://unpkg.com data:; "
        f"connect-src {' '.join(connect_src)}"
    )
    response["Content-Security-Policy"] = csp
    return response


def favicon_view(_: HttpRequest) -> HttpResponse:
    return HttpResponse(status=204)


@csrf_exempt
def ai_proxy_view(request: HttpRequest, path: str = "") -> HttpResponse:
    import os
    ai_base = os.environ.get("AI_SERVICE_URL", "http://ai-service:8001")
    target_url = f"{ai_base}/api/ai/{path}"
    qs = request.META.get("QUERY_STRING", "")
    if qs:
        target_url += f"?{qs}"

    headers: dict[str, str] = {}
    if request.content_type:
        headers["Content-Type"] = request.content_type
    if "HTTP_AUTHORIZATION" in request.META:
        headers["Authorization"] = request.META["HTTP_AUTHORIZATION"]

    try:
        req = Request(target_url, data=request.body or None, headers=headers, method=request.method)
        with urlopen(req, timeout=30) as resp:
            return HttpResponse(
                resp.read(),
                status=resp.status,
                content_type=resp.headers.get("Content-Type", "application/json"),
            )
    except HTTPError as e:
        return HttpResponse(
            e.read(),
            status=e.code,
            content_type=e.headers.get("Content-Type", "application/json"),
        )
    except URLError:
        return JsonResponse({"error": "ai_service_unavailable"}, status=503)
