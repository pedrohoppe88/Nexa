import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from django.conf import settings
from django.db import IntegrityError, connection, transaction


def create_account(*, email: str, password: str, name: str, company: str | None, role: str = "user") -> int:
    with connection.cursor() as cursor:
        try:
            enc_key = str(getattr(settings, "DATA_ENCRYPTION_KEY", "") or "").strip()
            # A função no SQL pode ter duas assinaturas diferentes:
            # - create_account(email, password, name, company, role)
            # - create_account(email, password, name, company, enc_key, role)
            # Para evitar erros de “function does not exist” por tipos genéricos (unknown),
            # forçamos casts para text.
            # Assinatura real (conforme SQL bootstrap):
            # - create_account(email text, password text)
            # - create_account(email text, password text, name text, company text)
            # - create_account(email text, password text, name text, company text, enc_key text)
            # Obs: o “role” não faz parte da assinatura de create_account neste schema.
            # Assim, para manter compatibilidade, chamamos a assinatura existente e
            # depois ajustamos o role na tabela (se necessário).
            if enc_key:
                cursor.execute(
                    """
                    select public.create_account(
                      %s::text, %s::text, %s::text, %s::text, %s::text
                    )
                    """,
                    [email, password, name, company, enc_key],
                )
            else:
                cursor.execute(
                    """
                    select public.create_account(
                      %s::text, %s::text, %s::text, %s::text
                    )
                    """,
                    [email, password, name, company],
                )


        except IntegrityError as exc:
            raise ValueError("email_exists") from exc
        account_id = cursor.fetchone()[0]
        return int(account_id)


def create_or_reset_client_portal_account(
    *,
    supplier_account_id: int,
    client_id: int,
    password: str,
) -> dict:
    try:
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT name, email, company, status
                    FROM public.clients
                    WHERE id = %s AND account_id = %s
                    FOR UPDATE
                    """,
                    [client_id, supplier_account_id],
                )
                client = cursor.fetchone()
                if not client:
                    raise ValueError("client_not_found")
                if client[3] != "ativo":
                    raise ValueError("client_inactive")

                name, email, company = client[0], str(client[1]), client[2]
                cursor.execute(
                    "SELECT id FROM public.accounts WHERE client_id = %s FOR UPDATE",
                    [client_id],
                )
                existing = cursor.fetchone()
                if existing:
                    account_id = int(existing[0])
                    cursor.execute(
                        """
                        UPDATE public.accounts
                        SET email = %s,
                            name = %s,
                            password_hash = crypt(%s, gen_salt('bf', 10)),
                            is_active = TRUE,
                            access_status = 'ATIVO',
                            must_change_password = FALSE
                        WHERE id = %s
                        """,
                        [email, name, password, account_id],
                    )
                    action = "updated"
                else:
                    account_id = create_account(
                        email=email,
                        password=password,
                        name=name,
                        company=company or None,
                    )
                    cursor.execute(
                        """
                        UPDATE public.accounts
                        SET client_id = %s, access_status = 'ATIVO', must_change_password = FALSE
                        WHERE id = %s
                        """,
                        [client_id, account_id],
                    )
                    action = "created"

                clear_login_failures(identifier=email)

        return {"id": account_id, "email": email, "action": action}
    except IntegrityError as exc:
        raise ValueError("email_exists") from exc


def get_client_portal_context(account_id: int) -> dict | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT a.client_id, c.account_id, a.is_active, a.access_status, c.status
            FROM public.accounts a
            LEFT JOIN public.clients c ON c.id = a.client_id
            WHERE a.id = %s
            """,
            [account_id],
        )
        row = cursor.fetchone()

    if not row or row[0] is None:
        return None

    return {
        "client_id": int(row[0]),
        "supplier_account_id": int(row[1]) if row[1] is not None else None,
        "active": bool(row[2]) and row[3] == "ATIVO" and row[4] == "ativo",
    }


def authenticate_account(*, email: str, password: str) -> tuple[int, str] | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select a.id, a.role,
                   (
                     a.is_active
                     AND a.access_status = 'ATIVO'
                     AND a.password_hash = crypt(%s, a.password_hash)
                     AND (
                       a.client_id IS NULL
                       OR EXISTS (
                         SELECT 1
                         FROM public.clients c
                         WHERE c.id = a.client_id
                           AND c.status = 'ativo'
                       )
                     )
                   ) AS ok
            from public.accounts a
            where a.email = %s
            """,
            [password, email]
        )
        row = cursor.fetchone()
        if not row:
            return None
        account_id, role, ok = row
        
        if ok:
            # Update last login
            cursor.execute("update public.accounts set last_login_at = now() where id = %s", [account_id])
            return int(account_id), str(role)
        return None


def get_login_retry_after_seconds(*, identifier: str) -> int | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select greatest(0, floor(extract(epoch from locked_until - now())))::int
            from public.login_throttles
            where identifier = %s
              and locked_until > now()
            """,
            [identifier],
        )
        row = cursor.fetchone()
        if not row:
            return None
        retry_after = row[0]
        return int(retry_after) if retry_after is not None else None


def record_login_failure(
    *, identifier: str, max_attempts: int, lock_minutes: int
) -> int | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            with upsert as (
              insert into public.login_throttles (
                identifier,
                failed_count,
                first_failed_at,
                last_failed_at,
                updated_at
              )
              values (%s, 1, now(), now(), now())
              on conflict (identifier) do update
              set
                failed_count = case
                  when public.login_throttles.locked_until is not null
                       and public.login_throttles.locked_until > now()
                    then public.login_throttles.failed_count
                  when public.login_throttles.locked_until is not null
                       and public.login_throttles.locked_until <= now()
                    then 1
                  else public.login_throttles.failed_count + 1
                end,
                first_failed_at = case
                  when public.login_throttles.locked_until is not null
                       and public.login_throttles.locked_until <= now()
                    then now()
                  when public.login_throttles.first_failed_at is null
                    then now()
                  else public.login_throttles.first_failed_at
                end,
                last_failed_at = now(),
                locked_until = case
                  when public.login_throttles.locked_until is not null
                       and public.login_throttles.locked_until > now()
                    then public.login_throttles.locked_until
                  when (
                    case
                      when public.login_throttles.locked_until is not null
                           and public.login_throttles.locked_until <= now()
                        then 1
                      else public.login_throttles.failed_count + 1
                    end
                  ) >= %s
                    then now() + (%s * interval '1 minute')
                  else null
                end,
                updated_at = now()
              returning locked_until
            )
            select
              case
                when locked_until is not null and locked_until > now()
                  then greatest(0, floor(extract(epoch from locked_until - now())))::int
                else null
              end as retry_after_seconds
            from upsert
            """,
            [identifier, int(max_attempts), int(lock_minutes)],
        )
        row = cursor.fetchone()
        if not row:
            return None
        retry_after = row[0]
        return int(retry_after) if retry_after is not None else None


def clear_login_failures(*, identifier: str) -> None:
    with connection.cursor() as cursor:
        cursor.execute("delete from public.login_throttles where identifier = %s", [identifier])


def set_account_consents(
    *,
    account_id: int,
    terms_version: str,
    privacy_version: str,
    accept_terms: bool,
    accept_privacy: bool,
    marketing_opt_in: bool | None = None,
) -> None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            update public.accounts
            set
              terms_version = case when %s then %s else terms_version end,
              terms_accepted_at = case when %s then now() else terms_accepted_at end,
              privacy_version = case when %s then %s else privacy_version end,
              privacy_accepted_at = case when %s then now() else privacy_accepted_at end,
              marketing_opt_in = case when %s is null then marketing_opt_in else %s end,
              marketing_opt_in_at = case
                when %s is null then marketing_opt_in_at
                when %s then now()
                else marketing_opt_in_at
              end
            where id = %s
            """,
            [
                bool(accept_terms),
                str(terms_version),
                bool(accept_terms),
                bool(accept_privacy),
                str(privacy_version),
                bool(accept_privacy),
                marketing_opt_in,
                bool(marketing_opt_in) if marketing_opt_in is not None else None,
                marketing_opt_in,
                bool(marketing_opt_in) if marketing_opt_in is not None else None,
                int(account_id),
            ],
        )


def get_account_consents(account_id: int) -> dict:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select
              terms_version,
              terms_accepted_at,
              privacy_version,
              privacy_accepted_at,
              marketing_opt_in,
              marketing_opt_in_at
            from public.accounts
            where id = %s
            """,
            [int(account_id)],
        )
        row = cursor.fetchone()
        if not row:
            return {}
        (
            terms_version,
            terms_accepted_at,
            privacy_version,
            privacy_accepted_at,
            marketing_opt_in,
            marketing_opt_in_at,
        ) = row
        return {
            "termsVersion": str(terms_version) if terms_version else None,
            "termsAcceptedAt": terms_accepted_at.isoformat() if terms_accepted_at else None,
            "privacyVersion": str(privacy_version) if privacy_version else None,
            "privacyAcceptedAt": privacy_accepted_at.isoformat() if privacy_accepted_at else None,
            "marketingOptIn": bool(marketing_opt_in),
            "marketingOptInAt": marketing_opt_in_at.isoformat() if marketing_opt_in_at else None,
        }


def delete_account(*, account_id: int) -> bool:
    with connection.cursor() as cursor:
        cursor.execute("select email from public.accounts where id = %s", [int(account_id)])
        row = cursor.fetchone()
        if not row:
            return False
        email = str(row[0] or "")
        cursor.execute("delete from public.refresh_tokens where account_id = %s", [int(account_id)])
        cursor.execute("delete from public.accounts where id = %s", [int(account_id)])
        if email:
            cursor.execute("delete from public.login_throttles where identifier = %s", [email])
        return True


def get_account_by_id(account_id: int) -> dict:
    with connection.cursor() as cursor:
        enc_key = str(getattr(settings, "DATA_ENCRYPTION_KEY", "") or "").strip()
        if enc_key:
            cursor.execute(
                """
                select
                  a.id,
                  a.email,
                  a.name,
                  case
                  when a.company is not null then a.company
                  when a.company_enc is not null then public.decrypt_text_aes256(a.company_enc, %s)
                    else null
                  end as company,
                  a.role,
                  a.client_id
                from public.accounts a
                where a.id = %s
                """,
                [enc_key, account_id],
            )
        else:
            cursor.execute(
                "select id, email, name, company, role, client_id from public.accounts where id = %s",
                [account_id],
            )
        row = cursor.fetchone()
        if not row:
            return {"id": account_id}

        id_, email, name, company, role, client_id = row
        if name is None:
            name = str(email).split("@")[0]
        user = {"id": int(id_), "email": str(email), "name": str(name), "role": str(role)}
        user["accountType"] = "buyer" if client_id is not None else "company"
        if client_id is not None:
            user["clientId"] = int(client_id)
        if company:
            user["company"] = str(company)
        return user


def list_all_accounts() -> list[dict]:
    with connection.cursor() as cursor:
        enc_key = str(getattr(settings, "DATA_ENCRYPTION_KEY", "") or "").strip()
        if enc_key:
            cursor.execute(
                """
                select
                  id,
                  email,
                  name,
                  case
                    when company is not null then company
                    when company_enc is not null then public.decrypt_text_aes256(company_enc, %s)
                    else null
                  end as company,
                  role,
                  is_active,
                  created_at
                from public.accounts
                order by created_at desc
                """,
                [enc_key],
            )
        else:
            cursor.execute(
                "select id, email, name, company, role, is_active, created_at from public.accounts order by created_at desc"
            )

        columns = [col[0] for col in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]


def update_account_role(account_id: int, new_role: str) -> bool:
    if new_role not in ("user", "super_admin"):
        return False
    with connection.cursor() as cursor:
        cursor.execute(
            "update public.accounts set role = %s where id = %s", [new_role, int(account_id)]
        )
        return cursor.rowcount > 0


def _hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def issue_refresh_token(*, account_id: int, ttl_seconds: int) -> str:
    token = secrets.token_urlsafe(48)
    token_hash = _hash_refresh_token(token)
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)

    with connection.cursor() as cursor:
        cursor.execute(
            """
            insert into public.refresh_tokens (account_id, token_hash, expires_at)
            values (%s, %s, %s)
            """,
            [account_id, token_hash, expires_at],
        )

    return token


def rotate_refresh_token(*, current_token: str, ttl_seconds: int) -> tuple[int | None, str | None]:
    current_hash = _hash_refresh_token(current_token)
    new_token = secrets.token_urlsafe(48)
    new_hash = _hash_refresh_token(new_token)
    new_expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)

    with connection.cursor() as cursor:
        cursor.execute(
            """
            select id, account_id
            from public.refresh_tokens
            where token_hash = %s
              and revoked_at is null
              and expires_at > now()
            """,
            [current_hash],
        )
        row = cursor.fetchone()
        if not row:
            return None, None
        token_id, account_id = row

        cursor.execute(
            """
            update public.refresh_tokens
            set revoked_at = now(), replaced_by_hash = %s
            where id = %s
            """,
            [new_hash, token_id],
        )
        cursor.execute(
            """
            insert into public.refresh_tokens (account_id, token_hash, expires_at)
            values (%s, %s, %s)
            """,
            [account_id, new_hash, new_expires_at],
        )

    return int(account_id), new_token


def revoke_refresh_token(*, token: str) -> bool:
    token_hash = _hash_refresh_token(token)
    with connection.cursor() as cursor:
        cursor.execute(
            """
            update public.refresh_tokens
            set revoked_at = now()
            where token_hash = %s and revoked_at is null
            """,
            [token_hash],
        )
        return cursor.rowcount > 0
