import json
from django.db import connection

def create_audit_log(
    account_id: int | None,
    event_type: str,
    level: str,
    message: str,
    method: str | None = None,
    path: str | None = None,
    status_code: int | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
    latency_ms: float | None = None,
    metadata: dict | None = None
):
    with connection.cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO public.audit_logs (
                account_id, event_type, level, message, method, path, 
                status_code, ip_address, user_agent, latency_ms, metadata
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                account_id, event_type, level, message, method, path,
                status_code, ip_address, user_agent, latency_ms,
                json.dumps(metadata or {})
            ]
        )

def list_audit_logs(account_id: int, limit: int = 100):
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT id, event_type, level, message, method, path, 
                   status_code, ip_address, user_agent, latency_ms, 
                   metadata, created_at
            FROM public.audit_logs
            WHERE account_id = %s OR account_id IS NULL
            ORDER BY created_at DESC
            LIMIT %s
            """,
            [account_id, limit]
        )
        columns = [col[0] for col in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]
