import json
from datetime import date
from decimal import Decimal, InvalidOperation

from django.db import IntegrityError, connection, transaction

from nexa_backend.db_finance import create_sale_receivables, upsert_sale_revenue


def _format_cpf_cnpj(value: str | None) -> str | None:
    if not value:
        return None
    digits = "".join(ch for ch in str(value) if ch.isdigit())
    if len(digits) == 11:
        return f"{digits[0:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:11]}"
    if len(digits) == 14:
        return f"{digits[0:2]}.{digits[2:5]}.{digits[5:8]}/{digits[8:12]}-{digits[12:14]}"
    return str(value)


def _row_to_client(row) -> dict:
    (
        client_id,
        name,
        email,
        phone,
        cpf_cnpj,
        client_type,
        birth_date,
        city,
        state,
        cep,
        address_street,
        address_number,
        address_complement,
        address_neighborhood,
        address,
        social,
        preferences,
        company,
        status,
        last_contact_at,
        total_spend_cents,
        purchases_count,
        avg_ticket_cents,
        recurrence_days,
        last_purchase_at,
    ) = row
    preferences_value = {}
    if isinstance(preferences, dict):
        preferences_value = preferences
    elif isinstance(preferences, str) and preferences:
        try:
            preferences_value = json.loads(preferences)
        except Exception:
            preferences_value = {}

    return {
        "id": int(client_id),
        "name": str(name or ""),
        "email": str(email or ""),
        "phone": str(phone) if phone else None,
        "cpfCnpj": _format_cpf_cnpj(str(cpf_cnpj) if cpf_cnpj else None),
        "clientType": str(client_type) if client_type else None,
        "birthDate": birth_date.isoformat() if birth_date else None,
        "city": str(city) if city else None,
        "state": str(state) if state else None,
        "cep": str(cep) if cep else None,
        "addressStreet": str(address_street) if address_street else None,
        "addressNumber": str(address_number) if address_number else None,
        "addressComplement": str(address_complement) if address_complement else None,
        "addressNeighborhood": str(address_neighborhood) if address_neighborhood else None,
        "address": str(address) if address else None,
        "social": str(social) if social else None,
        "preferences": preferences_value if isinstance(preferences_value, dict) else {},
        "company": str(company) if company else None,
        "status": str(status or "ativo"),
        "lastContactAt": last_contact_at.isoformat() if last_contact_at else None,
        "totalSpendCents": int(total_spend_cents or 0),
        "purchasesCount": int(purchases_count or 0),
        "avgTicketCents": int(avg_ticket_cents or 0),
        "recurrenceDays": int(recurrence_days) if recurrence_days is not None else None,
        "lastPurchaseAt": last_purchase_at.isoformat() if last_purchase_at else None,
    }


def list_clients(*, account_id: int) -> list[dict]:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select
              id,
              name,
              email,
              phone,
              cpf_cnpj,
              client_type,
              birth_date,
              city,
              state,
              cep,
              address_street,
              address_number,
              address_complement,
              address_neighborhood,
              address,
              social,
              preferences,
              company,
              status,
              last_contact_at,
              total_spend_cents,
              coalesce(pagg.purchases_count, 0) as purchases_count,
              coalesce(pagg.avg_ticket_cents, 0) as avg_ticket_cents,
              pagg.recurrence_days as recurrence_days,
              pagg.last_purchase_at as last_purchase_at
            from public.clients c
            left join lateral (
              select
                count(*)::int as purchases_count,
                round(avg(amount_cents))::bigint as avg_ticket_cents,
                case
                  when count(*) >= 2
                    then round(extract(epoch from (max(purchased_at) - min(purchased_at))) / 86400 / (count(*) - 1))::int
                  else null
                end as recurrence_days,
                max(purchased_at) as last_purchase_at
              from public.client_purchases p
              where p.account_id = c.account_id
                and p.client_id = c.id
            ) pagg on true
            where account_id = %s
            order by name asc, id asc
            """,
            [int(account_id)],
        )
        return [_row_to_client(row) for row in cursor.fetchall()]


def get_client(*, account_id: int, client_id: int) -> dict | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select
              id,
              name,
              email,
              phone,
              cpf_cnpj,
              client_type,
              birth_date,
              city,
              state,
              cep,
              address_street,
              address_number,
              address_complement,
              address_neighborhood,
              address,
              social,
              preferences,
              company,
              status,
              last_contact_at,
              total_spend_cents,
              coalesce(pagg.purchases_count, 0) as purchases_count,
              coalesce(pagg.avg_ticket_cents, 0) as avg_ticket_cents,
              pagg.recurrence_days as recurrence_days,
              pagg.last_purchase_at as last_purchase_at
            from public.clients c
            left join lateral (
              select
                count(*)::int as purchases_count,
                round(avg(amount_cents))::bigint as avg_ticket_cents,
                case
                  when count(*) >= 2
                    then round(extract(epoch from (max(purchased_at) - min(purchased_at))) / 86400 / (count(*) - 1))::int
                  else null
                end as recurrence_days,
                max(purchased_at) as last_purchase_at
              from public.client_purchases p
              where p.account_id = c.account_id
                and p.client_id = c.id
            ) pagg on true
            where account_id = %s
              and id = %s
            """,
            [int(account_id), int(client_id)],
        )
        row = cursor.fetchone()
        return _row_to_client(row) if row else None


def get_client_by_phone(*, account_id: int, phone_digits: str) -> dict | None:
    digits = "".join(ch for ch in str(phone_digits or "") if ch.isdigit())
    if not digits:
        return None

    with connection.cursor() as cursor:
        cursor.execute(
            """
            select
              id,
              name,
              email,
              phone,
              cpf_cnpj,
              client_type,
              birth_date,
              city,
              state,
              cep,
              address_street,
              address_number,
              address_complement,
              address_neighborhood,
              address,
              social,
              preferences,
              company,
              status,
              last_contact_at,
              total_spend_cents,
              coalesce(pagg.purchases_count, 0) as purchases_count,
              coalesce(pagg.avg_ticket_cents, 0) as avg_ticket_cents,
              pagg.recurrence_days as recurrence_days,
              pagg.last_purchase_at as last_purchase_at
            from public.clients c
            left join lateral (
              select
                count(*)::int as purchases_count,
                round(avg(amount_cents))::bigint as avg_ticket_cents,
                case
                  when count(*) >= 2
                    then round(extract(epoch from (max(purchased_at) - min(purchased_at))) / 86400 / (count(*) - 1))::int
                  else null
                end as recurrence_days,
                max(purchased_at) as last_purchase_at
              from public.client_purchases p
              where p.account_id = c.account_id
                and p.client_id = c.id
            ) pagg on true
            where c.account_id = %s
              and regexp_replace(coalesce(c.phone, ''), '\\D', '', 'g') = %s
            order by c.id asc
            limit 1
            """,
            [int(account_id), str(digits)],
        )
        row = cursor.fetchone()
        return _row_to_client(row) if row else None


def create_client(
    *,
    account_id: int,
    name: str,
    email: str,
    phone: str | None,
    cpf_cnpj: str | None,
    client_type: str | None,
    birth_date: str | None,
    city: str | None,
    state: str | None,
    cep: str | None,
    address_street: str | None,
    address_number: str | None,
    address_complement: str | None,
    address_neighborhood: str | None,
    address: str | None,
    social: str | None,
    preferences: dict | None,
    company: str | None,
    status: str,
) -> dict:
    with connection.cursor() as cursor:
        try:
            cursor.execute(
                """
                insert into public.clients (
                  account_id,
                  name,
                  email,
                  phone,
                  cpf_cnpj,
                  client_type,
                  birth_date,
                  city,
                  state,
                  cep,
                  address_street,
                  address_number,
                  address_complement,
                  address_neighborhood,
                  address,
                  social,
                  preferences,
                  company,
                  status,
                  last_contact_at,
                  total_spend_cents,
                  created_at,
                  updated_at
                )
                values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, now(), 0, now(), now())
                returning
                  id,
                  name,
                  email,
                  phone,
                  cpf_cnpj,
                  client_type,
                  birth_date,
                  city,
                  state,
                  cep,
                  address_street,
                  address_number,
                  address_complement,
                  address_neighborhood,
                  address,
                  social,
                  preferences,
                  company,
                  status,
                  last_contact_at,
                  total_spend_cents,
                  0::int as purchases_count,
                  0::bigint as avg_ticket_cents,
                  null::int as recurrence_days,
                  null::timestamptz as last_purchase_at
                """,
                [
                    int(account_id),
                    str(name),
                    str(email),
                    str(phone) if phone else None,
                    str(cpf_cnpj) if cpf_cnpj else None,
                    str(client_type) if client_type else None,
                    str(birth_date) if birth_date else None,
                    str(city) if city else None,
                    str(state) if state else None,
                    str(cep) if cep else None,
                    str(address_street) if address_street else None,
                    str(address_number) if address_number else None,
                    str(address_complement) if address_complement else None,
                    str(address_neighborhood) if address_neighborhood else None,
                    str(address) if address else None,
                    str(social) if social else None,
                    json.dumps(preferences if isinstance(preferences, dict) else {}),
                    str(company) if company else None,
                    str(status),
                ],
            )
        except IntegrityError as exc:
            msg = str(exc).lower()
            if "clients_account_cpf_cnpj_uidx" in msg:
                raise ValueError("cpf_cnpj_exists") from exc
            raise ValueError("email_exists") from exc
        row = cursor.fetchone()
        return _row_to_client(row)


def update_client(
    *,
    account_id: int,
    client_id: int,
    name: str,
    email: str,
    phone: str | None,
    cpf_cnpj: str | None,
    client_type: str | None,
    birth_date: str | None,
    city: str | None,
    state: str | None,
    cep: str | None,
    address_street: str | None,
    address_number: str | None,
    address_complement: str | None,
    address_neighborhood: str | None,
    address: str | None,
    social: str | None,
    preferences: dict | None,
    company: str | None,
    status: str,
) -> dict | None:
    with transaction.atomic():
        with connection.cursor() as cursor:
            try:
                cursor.execute(
                    """
                    update public.clients
                    set
                      name = %s,
                      email = %s,
                      phone = %s,
                      cpf_cnpj = %s,
                      client_type = %s,
                      birth_date = %s,
                      city = %s,
                      state = %s,
                      cep = %s,
                      address_street = %s,
                      address_number = %s,
                      address_complement = %s,
                      address_neighborhood = %s,
                      address = %s,
                      social = %s,
                      preferences = %s::jsonb,
                      company = %s,
                      status = %s,
                      updated_at = now()
                    where account_id = %s
                      and id = %s
                    returning id
                    """,
                    [
                        str(name),
                        str(email),
                        str(phone) if phone else None,
                        str(cpf_cnpj) if cpf_cnpj else None,
                        str(client_type) if client_type else None,
                        str(birth_date) if birth_date else None,
                        str(city) if city else None,
                        str(state) if state else None,
                        str(cep) if cep else None,
                        str(address_street) if address_street else None,
                        str(address_number) if address_number else None,
                        str(address_complement) if address_complement else None,
                        str(address_neighborhood) if address_neighborhood else None,
                        str(address) if address else None,
                        str(social) if social else None,
                        json.dumps(preferences if isinstance(preferences, dict) else {}),
                        str(company) if company else None,
                        str(status),
                        int(account_id),
                        int(client_id),
                    ],
                )
                updated = cursor.fetchone()
                if not updated:
                    return None

                cursor.execute(
                    """
                    UPDATE public.accounts a
                    SET email = %s, name = %s
                    FROM public.clients c
                    WHERE a.client_id = c.id
                      AND c.account_id = %s
                      AND c.id = %s
                    """,
                    [str(email), str(name), int(account_id), int(client_id)],
                )
            except IntegrityError as exc:
                msg = str(exc).lower()
                if "clients_account_cpf_cnpj_uidx" in msg:
                    raise ValueError("cpf_cnpj_exists") from exc
                raise ValueError("email_exists") from exc
            if not updated:
                return None

            cursor.execute(
                """
                select
                  id,
                  name,
                  email,
                  phone,
                  cpf_cnpj,
                  client_type,
                  birth_date,
                  city,
                  state,
                  cep,
                  address_street,
                  address_number,
                  address_complement,
                  address_neighborhood,
                  address,
                  social,
                  preferences,
                  company,
                  status,
                  last_contact_at,
                  total_spend_cents,
                  coalesce(pagg.purchases_count, 0) as purchases_count,
                  coalesce(pagg.avg_ticket_cents, 0) as avg_ticket_cents,
                  pagg.recurrence_days as recurrence_days,
                  pagg.last_purchase_at as last_purchase_at
                from public.clients c
                left join lateral (
                  select
                    count(*)::int as purchases_count,
                    round(avg(amount_cents))::bigint as avg_ticket_cents,
                    case
                      when count(*) >= 2
                        then round(extract(epoch from (max(purchased_at) - min(purchased_at))) / 86400 / (count(*) - 1))::int
                      else null
                    end as recurrence_days,
                    max(purchased_at) as last_purchase_at
                  from public.client_purchases p
                  where p.account_id = c.account_id
                    and p.client_id = c.id
                ) pagg on true
                where c.account_id = %s
                  and c.id = %s
                """,
                [int(account_id), int(client_id)],
            )
            row = cursor.fetchone()
            return _row_to_client(row) if row else None


def delete_client(*, account_id: int, client_id: int) -> bool:
    with connection.cursor() as cursor:
        cursor.execute(
            "delete from public.clients where account_id = %s and id = %s",
            [int(account_id), int(client_id)],
        )
        return bool(cursor.rowcount and int(cursor.rowcount) > 0)


def list_client_purchases(*, account_id: int, client_id: int) -> list[dict]:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select id, purchased_at, amount_cents, status, payment_method_id, installments_count,
                   items, estimated_cost_cents, estimated_profit_cents, notes
            from public.client_purchases
            where account_id = %s
              and client_id = %s
            order by purchased_at desc, id desc
            """,
            [int(account_id), int(client_id)],
        )
        out = []
        for (
            purchase_id,
            purchased_at,
            amount_cents,
            status,
            payment_method_id,
            installments_count,
            items,
            estimated_cost_cents,
            estimated_profit_cents,
            notes,
        ) in cursor.fetchall():
            out.append(
                {
                    "id": int(purchase_id),
                    "purchasedAt": purchased_at.isoformat() if purchased_at else None,
                    "amountCents": int(amount_cents or 0),
                    "status": str(status or "pago"),
                    "paymentMethodId": int(payment_method_id) if payment_method_id is not None else None,
                    "installmentsCount": int(installments_count or 1),
                    "items": items if isinstance(items, list) else [],
                    "estimatedCostCents": int(estimated_cost_cents or 0),
                    "estimatedProfitCents": int(estimated_profit_cents or 0),
                    "notes": str(notes) if notes else None,
                }
            )
        return out


def _to_decimal_qty(value) -> Decimal | None:
    if isinstance(value, bool):
        return None
    if value is None:
        return None
    if isinstance(value, (int, float)):
        try:
            d = Decimal(str(value))
        except (InvalidOperation, ValueError):
            return None
    elif isinstance(value, str):
        raw = value.strip().replace(",", ".")
        if not raw:
            return None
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
    if d <= 0:
        return None
    if d > Decimal("999999999.999"):
        return None
    return d.quantize(Decimal("0.001"))


def _compute_estimated_cost_cents(*, account_id: int, items: list[dict]) -> int:
    if not items:
        return 0
    normalized: list[tuple[int, Decimal]] = []
    product_ids: set[int] = set()
    for raw in items:
        if not isinstance(raw, dict):
            raise ValueError("invalid_payload")
        product_id = raw.get("productId")
        qty = _to_decimal_qty(raw.get("quantity"))
        if not isinstance(product_id, int) or product_id <= 0 or qty is None:
            raise ValueError("invalid_payload")
        normalized.append((int(product_id), qty))
        product_ids.add(int(product_id))

    with connection.cursor() as cursor:
        cursor.execute(
            """
            select id, cost_cents
            from public.products
            where account_id = %s and id = any(%s)
            """,
            [int(account_id), list(product_ids)],
        )
        cost_by_id = {int(pid): int(cost_cents or 0) for pid, cost_cents in cursor.fetchall()}
        if len(cost_by_id) != len(product_ids):
            raise ValueError("invalid_payload")

    total = Decimal("0")
    for product_id, qty in normalized:
        cost_cents = Decimal(str(cost_by_id[product_id]))
        total += cost_cents * qty
    return int(total.quantize(Decimal("1")))


def add_client_purchase(
    *,
    account_id: int,
    client_id: int,
    purchased_at: str | None,
    amount_cents: int,
    status: str,
    payment_method_id: int | None,
    installments_count: int,
    items: list[dict] | None,
    notes: str | None,
) -> dict:
    items_list = items if isinstance(items, list) else []
    estimated_cost_cents = _compute_estimated_cost_cents(account_id=int(account_id), items=items_list)
    estimated_profit_cents = int(amount_cents) - int(estimated_cost_cents)

    with connection.cursor() as cursor:
        cursor.execute(
            """
            insert into public.client_purchases (
              account_id, client_id, purchased_at, amount_cents,
              status, payment_method_id, installments_count,
              items, estimated_cost_cents, estimated_profit_cents,
              notes
            )
            values (
              %s, %s, coalesce(%s::timestamptz, now()), %s,
              %s, %s, %s,
              %s::jsonb, %s, %s,
              %s
            )
            returning
              id, purchased_at, amount_cents, status, payment_method_id, installments_count,
              items, estimated_cost_cents, estimated_profit_cents, notes
            """,
            [
                int(account_id),
                int(client_id),
                str(purchased_at) if purchased_at else None,
                int(amount_cents),
                str(status),
                int(payment_method_id) if payment_method_id is not None else None,
                int(installments_count),
                json.dumps(items_list, separators=(",", ":")),
                int(estimated_cost_cents),
                int(estimated_profit_cents),
                notes,
            ],
        )
        (
            purchase_id,
            purchased_at_row,
            amount_cents_row,
            status_row,
            payment_method_id_row,
            installments_count_row,
            items_row,
            estimated_cost_cents_row,
            estimated_profit_cents_row,
            notes_row,
        ) = cursor.fetchone()
        cursor.execute(
            """
            update public.clients
            set
              total_spend_cents = total_spend_cents + %s,
              last_contact_at = greatest(last_contact_at, %s::timestamptz),
              updated_at = now()
            where account_id = %s
              and id = %s
            """,
            [
                int(amount_cents_row or 0),
                purchased_at_row.isoformat() if purchased_at_row else None,
                int(account_id),
                int(client_id),
            ],
        )
        purchased_on = purchased_at_row.date() if purchased_at_row else date.today()
        if int(installments_count_row or 1) > 1 or str(status_row or "") != "pago":
            create_sale_receivables(
                account_id=int(account_id),
                sale_id=int(purchase_id),
                purchased_on=purchased_on,
                total_amount_cents=int(amount_cents_row or 0),
                installments_count=int(installments_count_row or 1),
                status=str(status_row or "pendente"),
                payment_method_id=int(payment_method_id_row) if payment_method_id_row is not None else None,
            )
        if str(status_row or "") == "pago":
            upsert_sale_revenue(
                account_id=int(account_id),
                sale_id=int(purchase_id),
                amount_cents=int(amount_cents_row or 0),
                occurred_on=purchased_on.isoformat(),
                payment_method_id=int(payment_method_id_row) if payment_method_id_row is not None else None,
            )

        return {
            "id": int(purchase_id),
            "purchasedAt": purchased_at_row.isoformat() if purchased_at_row else None,
            "amountCents": int(amount_cents_row or 0),
            "status": str(status_row or "pago"),
            "paymentMethodId": int(payment_method_id_row) if payment_method_id_row is not None else None,
            "installmentsCount": int(installments_count_row or 1),
            "items": items_row if isinstance(items_row, list) else [],
            "estimatedCostCents": int(estimated_cost_cents_row or 0),
            "estimatedProfitCents": int(estimated_profit_cents_row or 0),
            "notes": str(notes_row) if notes_row else None,
        }


def delete_client_purchase(*, account_id: int, client_id: int, purchase_id: int) -> bool:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            delete from public.client_purchases
            where account_id = %s
              and client_id = %s
              and id = %s
            returning amount_cents
            """,
            [int(account_id), int(client_id), int(purchase_id)],
        )
        row = cursor.fetchone()
        if not row:
            return False
        (amount_cents,) = row
        cursor.execute(
            """
            update public.clients
            set
              total_spend_cents = greatest(total_spend_cents - %s, 0),
              last_contact_at = coalesce(
                (select max(purchased_at) from public.client_purchases p
                  where p.account_id = public.clients.account_id
                    and p.client_id = public.clients.id),
                now()
              ),
              updated_at = now()
            where account_id = %s
              and id = %s
            """,
            [int(amount_cents or 0), int(account_id), int(client_id)],
        )
        return True


def list_sales(
    *,
    account_id: int,
    q: str | None = None,
    client_id: int | None = None,
    purchased_from: str | None = None,
    purchased_to: str | None = None,
    limit: int = 200,
    offset: int = 0,
) -> list[dict]:
    query = str(q or "").strip()
    like = f"%{query}%" if query else ""
    safe_limit = min(500, max(1, int(limit)))
    safe_offset = max(0, int(offset))

    with connection.cursor() as cursor:
        cursor.execute(
            """
            select
              p.id,
              p.client_id,
              c.name,
              c.email,
              p.purchased_at,
              p.amount_cents,
              p.status,
              p.installments_count,
              p.estimated_cost_cents,
              p.estimated_profit_cents,
              p.notes
            from public.client_purchases p
            join public.clients c
              on c.account_id = p.account_id
             and c.id = p.client_id
            where p.account_id = %s
              and (%s::bigint is null or p.client_id = %s::bigint)
              and (%s::timestamptz is null or p.purchased_at >= %s::timestamptz)
              and (%s::timestamptz is null or p.purchased_at <= %s::timestamptz)
              and (%s = '' or c.name ilike %s or c.email ilike %s or coalesce(p.notes, '') ilike %s)
            order by p.purchased_at desc, p.id desc
            limit %s
            offset %s
            """,
            [
                int(account_id),
                int(client_id) if client_id is not None else None,
                int(client_id) if client_id is not None else None,
                str(purchased_from) if purchased_from else None,
                str(purchased_from) if purchased_from else None,
                str(purchased_to) if purchased_to else None,
                str(purchased_to) if purchased_to else None,
                like,
                like,
                like,
                like,
                safe_limit,
                safe_offset,
            ],
        )
        out = []
        for (
            sale_id,
            cid,
            cname,
            cemail,
            purchased_at,
            amount_cents,
            status,
            installments_count,
            estimated_cost_cents,
            estimated_profit_cents,
            notes,
        ) in cursor.fetchall():
            out.append(
                {
                    "id": int(sale_id),
                    "clientId": int(cid),
                    "clientName": str(cname or ""),
                    "clientEmail": str(cemail or ""),
                    "purchasedAt": purchased_at.isoformat() if purchased_at else None,
                    "amountCents": int(amount_cents or 0),
                    "status": str(status or "pago"),
                    "installmentsCount": int(installments_count or 1),
                    "estimatedCostCents": int(estimated_cost_cents or 0),
                    "estimatedProfitCents": int(estimated_profit_cents or 0),
                    "notes": str(notes) if notes else None,
                }
            )
        return out


def count_clients(*, account_id: int) -> int:
    with connection.cursor() as cursor:
        cursor.execute(
            "select count(*)::int from public.clients where account_id = %s",
            [int(account_id)],
        )
        row = cursor.fetchone()
        return int(row[0] or 0) if row else 0


def dashboard_sales_summary(*, account_id: int) -> dict:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select
              coalesce(sum(case when status = 'pago' then amount_cents else 0 end), 0)::bigint as revenue_cents,
              count(*)::int as sales_count,
              coalesce(round(avg(case when status = 'pago' then amount_cents else null end)), 0)::bigint as avg_ticket_cents
            from public.client_purchases
            where account_id = %s
              and purchased_at >= date_trunc('month', now())
              and purchased_at < (date_trunc('month', now()) + interval '1 month')
            """,
            [int(account_id)],
        )
        revenue_cents, sales_count, avg_ticket_cents = cursor.fetchone() or (0, 0, 0)

        cursor.execute(
            """
            with months as (
              select generate_series(
                date_trunc('month', now()) - interval '11 months',
                date_trunc('month', now()),
                interval '1 month'
              ) as m
            ),
            agg as (
              select
                date_trunc('month', purchased_at) as m,
                coalesce(sum(case when status = 'pago' then amount_cents else 0 end), 0)::bigint as revenue_cents
              from public.client_purchases
              where account_id = %s
                and purchased_at >= (select min(m) from months)
                and purchased_at < (date_trunc('month', now()) + interval '1 month')
              group by 1
            )
            select
              to_char(months.m, 'YYYY-MM') as month,
              coalesce(agg.revenue_cents, 0)::bigint as revenue_cents
            from months
            left join agg on agg.m = months.m
            order by months.m asc
            """,
            [int(account_id)],
        )
        series = [{"month": str(m), "revenueCents": int(rc or 0)} for (m, rc) in cursor.fetchall()]

        cursor.execute(
            """
            select
              p.id,
              p.client_id,
              c.name,
              p.purchased_at,
              p.amount_cents,
              p.status,
              p.installments_count,
              p.estimated_profit_cents,
              p.notes
            from public.client_purchases p
            join public.clients c
              on c.account_id = p.account_id
             and c.id = p.client_id
            where p.account_id = %s
            order by p.purchased_at desc, p.id desc
            limit 8
            """,
            [int(account_id)],
        )
        recent_sales = []
        for sale_id, client_id, client_name, purchased_at, amount_cents, status, installments_count, estimated_profit_cents, notes in cursor.fetchall():
            recent_sales.append(
                {
                    "id": int(sale_id),
                    "clientId": int(client_id),
                    "clientName": str(client_name or ""),
                    "purchasedAt": purchased_at.isoformat() if purchased_at else None,
                    "amountCents": int(amount_cents or 0),
                    "status": str(status or "pago"),
                    "installmentsCount": int(installments_count or 1),
                    "estimatedProfitCents": int(estimated_profit_cents or 0),
                    "notes": str(notes) if notes else None,
                }
            )

        return {
            "revenueMonthCents": int(revenue_cents or 0),
            "salesMonthCount": int(sales_count or 0),
            "avgTicketMonthCents": int(avg_ticket_cents or 0),
            "series": series,
            "recentSales": recent_sales,
        }
