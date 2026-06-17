import base64
import hashlib
import hmac
import json
import os
from datetime import datetime
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Path, Query, Request, status
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row
from psycopg import Connection

import psycopg


app = FastAPI(title="Nexa - Rastabilidade")


def _get_db_conn() -> Connection:
    return psycopg.connect(
        host=os.environ.get("POSTGRES_HOST", "localhost"),
        port=int(os.environ.get("POSTGRES_PORT", "5432")),
        dbname=os.environ.get("POSTGRES_DB", "nexa"),
        user=os.environ.get("POSTGRES_USER", "nexa"),
        password=os.environ.get("POSTGRES_PASSWORD", "nexa"),
        row_factory=dict_row,
    )


def _jwt_signing_key() -> bytes:
    # Reaproveitamos a SECRET_KEY do mesmo projeto (env compartilhada)
    secret = os.environ.get("SECRET_KEY") or os.environ.get("DJANGO_SECRET_KEY") or ""
    if not secret:
        # fallback: para desenvolvimento
        secret = "dev-secret-change-me"
    return secret.encode("utf-8")


def _b64url_decode(raw: str) -> bytes | None:
    try:
        padded = raw + "=" * (-len(raw) % 4)
        return base64.urlsafe_b64decode(padded.encode("ascii"))
    except Exception:
        return None


def _jwt_decode_access(token: str) -> dict[str, Any] | None:
    parts = token.split(".")
    if len(parts) != 3:
        return None
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")

    def _hmac_hex(secret: bytes, body: bytes) -> bytes:
        return hmac.new(secret, body, hashlib.sha256).digest()

    expected = _hmac_hex(_jwt_signing_key(), signing_input)

    sig = _b64url_decode(sig_b64)
    if sig is None or not hmac.compare_digest(sig, expected):
        return None

    payload_raw = _b64url_decode(payload_b64)
    if payload_raw is None:
        return None
    try:
        payload = json.loads(payload_raw.decode("utf-8"))
    except Exception:
        return None

    exp = payload.get("exp")
    if not isinstance(exp, int) or exp <= int(datetime.utcnow().timestamp()):
        return None
    if payload.get("type") != "access":
        return None
    return payload


def _get_bearer_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    auth = authorization.strip()
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return None


def require_auth(authorization: str | None = Header(default=None)) -> int:
    token = _get_bearer_token(authorization)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="unauthorized")
    payload = _jwt_decode_access(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="unauthorized")
    account_id = payload.get("account_id")
    if not isinstance(account_id, int):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="unauthorized")
    return account_id


def _json_http_404():
    return JSONResponse(status_code=404, content={"error": "not_found"})


@app.get("/api/traceability/public/{qr}")
def public_traceability(qr: str = Path(..., min_length=1, max_length=2048)):
    """RN-033: QR expõe apenas dados públicos do lote."""
    # Nosso "qr" será o public_token_hash (string opaca).
    # (Você pode mudar para payload real depois; mantendo hash evita exposição de dados internos.)
    token_hash = qr.strip()

    with _get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                  tb.id AS traceability_batch_id,
                  tb.origin_property,
                  tb.harvest_date,
                  tb.processing_date,
                  tb.bottling_date,
                  tb.expiration_date,
                  tb.technical_responsible,
                  pb.batch_number,
                  pb.harvest_year
                FROM public.traceability_qr_codes q
                JOIN public.traceability_batches tb
                  ON tb.id = q.traceability_batch_id
                JOIN public.product_batches pb
                  ON pb.id = tb.product_batch_id
                WHERE q.public_token_hash = %s
                  AND tb.is_active = true
                """,
                (token_hash,),
            )
            row = cur.fetchone()
            if not row:
                return _json_http_404()

            # Certificações
            cur.execute(
                """
                SELECT certification_name, certification_issuer, issued_at, expires_at, document_url
                FROM public.traceability_certifications
                WHERE traceability_batch_id = %s
                  AND is_active = true
                ORDER BY created_at ASC
                """,
                (row["traceability_batch_id"],),
            )
            certs = cur.fetchall() or []

            # Ficha de qualidade
            cur.execute(
                """
                SELECT quality_data
                FROM public.traceability_quality_sheets
                WHERE traceability_batch_id = %s
                  AND is_active = true
                LIMIT 1
                """,
                (row["traceability_batch_id"],),
            )
            qs = cur.fetchone()

            # Histórico de movimentação (público)
            product_batch_id = row["product_batch_id"]
            cur.execute(
                """
                SELECT
                  m.type,
                  m.quantity,
                  m.reason,
                  m.created_at
                FROM public.inventory_movements m
                WHERE m.batch_id = %s
                ORDER BY m.created_at ASC
                """,
                (product_batch_id,),
            )
            movements = cur.fetchall() or []

            return {
                "traceability": {
                    "productBatchId": product_batch_id,
                    "batchNumber": row["batch_number"],
                    "safra": row["harvest_year"],
                    "originProperty": row["origin_property"],
                    "harvestDate": str(row["harvest_date"]),
                    "processingDate": str(row["processing_date"]) if row["processing_date"] else None,
                    "bottlingDate": str(row["bottling_date"]) if row["bottling_date"] else None,
                    "expirationDate": str(row["expiration_date"]) if row["expiration_date"] else None,
                    "technicalResponsible": row["technical_responsible"],
                    "certifications": certs,
                    "qualitySheet": qs["quality_data"] if qs else None,
                    "movements": [
                        {
                            "type": m["type"],
                            "quantity": str(m["quantity"]),
                            "reason": m["reason"],
                            "createdAt": str(m["created_at"]),
                        }
                        for m in movements
                    ],
                }
            }



@app.get("/api/traceability/lots/{batch_id}")
def get_traceability_lot(
    batch_id: int = Path(..., gt=0),
    account_id: int = Depends(require_auth),
):
    with _get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                  tb.id AS traceability_batch_id,
                  tb.origin_property,
                  tb.harvest_date,
                  tb.processing_date,
                  tb.bottling_date,
                  tb.expiration_date,
                  tb.technical_responsible,
                  tb.initial_quantity,
                  tb.sold_quantity,
                  pb.batch_number,
                  pb.harvest_year
                FROM public.traceability_batches tb
                JOIN public.product_batches pb
                  ON pb.id = tb.product_batch_id
                WHERE pb.id = %s
                  AND tb.account_id = %s
                  AND tb.is_active = true
                """,
                (batch_id, account_id),
            )
            row = cur.fetchone()
            if not row:
                return _json_http_404()

            cur.execute(
                """
                SELECT certification_name, certification_issuer, issued_at, expires_at, document_url, is_active
                FROM public.traceability_certifications
                WHERE traceability_batch_id = %s
                ORDER BY created_at ASC
                """,
                (row["traceability_batch_id"],),
            )
            certs = cur.fetchall() or []

            cur.execute(
                """
                SELECT quality_data, is_active
                FROM public.traceability_quality_sheets
                WHERE traceability_batch_id = %s
                ORDER BY created_at DESC
                LIMIT 1
                """,
                (row["traceability_batch_id"],),
            )
            qs = cur.fetchone()

            return {
                "lot": {
                    "id": row["traceability_batch_id"],
                    "productBatchId": batch_id,
                    "batchNumber": row["batch_number"],
                    "safra": row["harvest_year"],
                    "originProperty": row["origin_property"],
                    "harvestDate": str(row["harvest_date"]),
                    "processingDate": str(row["processing_date"]) if row["processing_date"] else None,
                    "bottlingDate": str(row["bottling_date"]) if row["bottling_date"] else None,
                    "expirationDate": str(row["expiration_date"]) if row["expiration_date"] else None,
                    "technicalResponsible": row["technical_responsible"],
                    "initialQuantity": str(row["initial_quantity"]),
                    "soldQuantity": str(row["sold_quantity"]),
                    "certifications": certs,
                    "qualitySheet": qs["quality_data"] if qs else None,
                }
            }


@app.post("/api/traceability/lots/{batch_id}")
def upsert_traceability_lot(
    request: Request,
    batch_id: int = Path(..., gt=0),
    account_id: int = Depends(require_auth),
):
    data = request.json()
    if not isinstance(data, dict):
        raise HTTPException(status_code=400, detail="invalid_payload")

    # RN-031 + RN-032
    origin_property = data.get("originProperty")
    harvest_date = data.get("harvestDate")
    initial_quantity = data.get("initialQuantity", 0)

    if not isinstance(origin_property, str) or not origin_property.strip():
        raise HTTPException(status_code=400, detail="invalid_payload")
    if not isinstance(harvest_date, str) or not harvest_date.strip():
        raise HTTPException(status_code=400, detail="invalid_payload")

    # Accept ISO date (YYYY-MM-DD)
    try:
        harvest_dt = harvest_date.strip()
        # validate via parse
        datetime.fromisoformat(harvest_dt)
    except Exception:
        raise HTTPException(status_code=400, detail="invalid_payload")

    try:
        initial_qty = str(initial_quantity)
        initial_qty_dec = float(initial_qty)  # keep simple for skeleton
    except Exception:
        raise HTTPException(status_code=400, detail="invalid_payload")

    processing_date = data.get("processingDate")
    bottling_date = data.get("bottlingDate")
    expiration_date = data.get("expirationDate")
    technical_responsible = data.get("technicalResponsible")

    # RN-034: audit if sold_quantity > 0 and fields changed.
    with _get_db_conn() as conn:
        with conn.cursor() as cur:
            # Check existing
            cur.execute(
                """
                SELECT id, origin_property, harvest_date, processing_date, bottling_date, expiration_date, technical_responsible, sold_quantity
                FROM public.traceability_batches tb
                JOIN public.product_batches pb
                  ON pb.id = tb.product_batch_id
                WHERE pb.id = %s AND tb.account_id = %s AND tb.is_active = true
                """,
                (batch_id, account_id),
            )
            existing = cur.fetchone()

            if existing:
                # audit if sold_quantity > 0 and any of key fields change
                sold_qty = float(existing["sold_quantity"] or 0)
                key_fields_changed = False
                for field, incoming in [
                    ("origin_property", origin_property),
                    ("harvest_date", harvest_dt),
                    ("processing_date", processing_date),
                    ("bottling_date", bottling_date),
                    ("expiration_date", expiration_date),
                    ("technical_responsible", technical_responsible),
                ]:
                    if incoming is None:
                        continue
                    if str(existing[field]) != str(incoming):
                        key_fields_changed = True

                if sold_qty > 0 and key_fields_changed:
                    cur.execute(
                        """
                        INSERT INTO public.audit_logs (account_id, event_type, level, message, path, created_at, metadata)
                        VALUES (%s, 'traceability_audit', 'WARNING', %s, %s, now(), %s)
                        """,
                        (
                            account_id,
                            "RN-034: traceability lot updated after sold",
                            f"/api/traceability/lots/{batch_id}",
                            json.dumps({"batchId": batch_id}).__str__(),
                        ),
                    )

                # update
                cur.execute(
                    """
                    UPDATE public.traceability_batches
                    SET origin_property=%s,
                        harvest_date=%s,
                        processing_date=%s,
                        bottling_date=%s,
                        expiration_date=%s,
                        technical_responsible=%s,
                        initial_quantity=%s,
                        updated_at=now()
                    WHERE id=%s AND account_id=%s
                    RETURNING id
                    """,
                    (
                        origin_property.strip(),
                        harvest_dt,
                        processing_date,
                        bottling_date,
                        expiration_date,
                        technical_responsible,
                        initial_qty,
                        existing["id"],
                        account_id,
                    ),
                )
                trace_id = cur.fetchone()["id"]
            else:
                # create (need product_batch_id already linked => batch_id)
                cur.execute(
                    """
                    INSERT INTO public.traceability_batches
                    (account_id, product_batch_id, origin_property, harvest_date, processing_date, bottling_date,
                     expiration_date, technical_responsible, initial_quantity)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    RETURNING id
                    """,
                    (
                        account_id,
                        batch_id,
                        origin_property.strip(),
                        harvest_dt,
                        processing_date,
                        bottling_date,
                        expiration_date,
                        technical_responsible,
                        initial_qty,
                    ),
                )
                trace_id = cur.fetchone()["id"]

    return {"ok": True, "traceabilityBatchId": trace_id}

