from __future__ import annotations

from datetime import date, timedelta

from django.db import IntegrityError, connection


DEFAULT_EXPENSE_CATEGORIES = (
    "produção",
    "embalagem",
    "frete",
    "marketing",
    "impostos",
    "mão de obra",
    "administrativo",
)


def _row_to_category(row) -> dict:
    category_id, name, kind, created_at = row
    return {
        "id": int(category_id),
        "name": str(name or ""),
        "kind": str(kind or "ambos"),
        "createdAt": created_at.isoformat() if created_at else None,
    }


def ensure_default_expense_categories(*, account_id: int) -> None:
    for name in DEFAULT_EXPENSE_CATEGORIES:
        try:
            create_finance_category(account_id=int(account_id), name=str(name), kind="despesa")
        except ValueError as exc:
            if str(exc) != "category_exists":
                raise


def list_finance_categories(*, account_id: int, kind: str | None = None) -> list[dict]:
    ensure_default_expense_categories(account_id=int(account_id))
    with connection.cursor() as cursor:
        params: list[object] = [int(account_id)]
        where = "where account_id = %s"
        if kind in ("receita", "despesa"):
            where += " and (kind = %s or kind = 'ambos')"
            params.append(str(kind))

        cursor.execute(
            f"""
            select id, name, kind, created_at
            from public.finance_categories
            {where}
            order by lower(name) asc, id asc
            """,
            params,
        )
        return [_row_to_category(row) for row in cursor.fetchall()]


def create_finance_category(*, account_id: int, name: str, kind: str) -> dict:
    try:
        kind_value = str(kind)
        if kind_value not in ("receita", "despesa", "ambos"):
            raise ValueError("invalid_payload")
        with connection.cursor() as cursor:
            cursor.execute(
                """
                insert into public.finance_categories (account_id, name, kind, created_at)
                values (%s, %s, %s, now())
                returning id, name, kind, created_at
                """,
                [int(account_id), str(name), kind_value],
            )
            return _row_to_category(cursor.fetchone())
    except IntegrityError as exc:
        msg = str(exc).lower()
        if "finance_categories_account_name_kind_uidx" in msg:
            raise ValueError("category_exists") from exc
        raise ValueError("invalid_payload") from exc


def delete_finance_category(*, account_id: int, category_id: int) -> bool:
    with connection.cursor() as cursor:
        cursor.execute(
            "delete from public.finance_categories where account_id = %s and id = %s",
            [int(account_id), int(category_id)],
        )
        return cursor.rowcount > 0


def _row_to_transaction(row) -> dict:
    (
        transaction_id,
        t_type,
        amount_cents,
        occurred_on,
        status,
        source_type,
        source_id,
        payment_method_id,
        reconciled,
        description,
        category_id,
        category_name,
        created_at,
        updated_at,
    ) = row
    return {
        "id": int(transaction_id),
        "type": str(t_type or ""),
        "amountCents": int(amount_cents or 0),
        "occurredOn": occurred_on.isoformat() if occurred_on else None,
        "status": str(status or "pago"),
        "sourceType": str(source_type) if source_type else None,
        "sourceId": int(source_id) if source_id is not None else None,
        "paymentMethodId": int(payment_method_id) if payment_method_id is not None else None,
        "reconciled": bool(reconciled),
        "description": str(description) if description else None,
        "category": (
            {"id": int(category_id), "name": str(category_name or "")}
            if category_id is not None
            else None
        ),
        "createdAt": created_at.isoformat() if created_at else None,
        "updatedAt": updated_at.isoformat() if updated_at else None,
    }


def list_finance_transactions(
    *,
    account_id: int,
    date_from: str | None,
    date_to: str | None,
    t_type: str | None,
    category_id: int | None,
    status: str | None,
) -> list[dict]:
    with connection.cursor() as cursor:
        where = ["t.account_id = %s"]
        params: list[object] = [int(account_id)]

        if t_type in ("receita", "despesa"):
            where.append("t.type = %s")
            params.append(str(t_type))

        if status in ("pendente", "pago", "cancelado"):
            where.append("t.status = %s")
            params.append(str(status))

        if category_id is not None:
            where.append("t.category_id = %s")
            params.append(int(category_id))

        if date_from:
            where.append("t.occurred_on >= %s")
            params.append(str(date_from))
        if date_to:
            where.append("t.occurred_on <= %s")
            params.append(str(date_to))

        cursor.execute(
            f"""
            select
              t.id,
              t.type,
              t.amount_cents,
              t.occurred_on,
              t.status,
              t.source_type,
              t.source_id,
              t.payment_method_id,
              t.reconciled,
              t.description,
              c.id as category_id,
              c.name as category_name,
              t.created_at,
              t.updated_at
            from public.finance_transactions t
            left join public.finance_categories c
              on c.id = t.category_id
             and c.account_id = t.account_id
            where {" and ".join(where)}
            order by t.occurred_on desc, t.id desc
            """,
            params,
        )
        return [_row_to_transaction(row) for row in cursor.fetchall()]


def create_finance_transaction(
    *,
    account_id: int,
    t_type: str,
    amount_cents: int,
    occurred_on: str | None,
    status: str,
    description: str | None,
    category_id: int | None,
    source_type: str | None = None,
    source_id: int | None = None,
    payment_method_id: int | None = None,
    reconciled: bool = False,
) -> dict:
    if str(t_type) not in ("receita", "despesa"):
        raise ValueError("invalid_payload")
    if str(status) not in ("pendente", "pago", "cancelado"):
        raise ValueError("invalid_payload")
    cents = int(amount_cents)
    if cents <= 0 or cents > 10_000_000_000:
        raise ValueError("invalid_payload")

    when = str(occurred_on or "")
    if not when:
        when = date.today().isoformat()

    with connection.cursor() as cursor:
        if source_type is not None and source_id is not None:
            cursor.execute(
                """
                insert into public.finance_transactions (
                  account_id, type, amount_cents, occurred_on, status, description, category_id,
                  source_type, source_id, payment_method_id, reconciled,
                  created_at, updated_at
                )
                values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, now(), now())
                on conflict do nothing
                returning
                  id, type, amount_cents, occurred_on, status,
                  source_type, source_id, payment_method_id, reconciled,
                  description, category_id, null::text as category_name, created_at, updated_at
                """,
                [
                    int(account_id),
                    str(t_type),
                    int(cents),
                    when,
                    str(status),
                    description,
                    int(category_id) if category_id is not None else None,
                    str(source_type),
                    int(source_id),
                    int(payment_method_id) if payment_method_id is not None else None,
                    bool(reconciled),
                ],
            )
            row = cursor.fetchone()
            if row:
                return _row_to_transaction(row)

            cursor.execute(
                """
                select
                  t.id, t.type, t.amount_cents, t.occurred_on, t.status,
                  t.source_type, t.source_id, t.payment_method_id, t.reconciled,
                  t.description, c.id as category_id, c.name as category_name, t.created_at, t.updated_at
                from public.finance_transactions t
                left join public.finance_categories c
                  on c.id = t.category_id
                 and c.account_id = t.account_id
                where t.account_id = %s and t.source_type = %s and t.source_id = %s and t.type = %s
                order by t.id desc
                limit 1
                """,
                [int(account_id), str(source_type), int(source_id), str(t_type)],
            )
            return _row_to_transaction(cursor.fetchone())

        cursor.execute(
            """
            insert into public.finance_transactions (
              account_id, type, amount_cents, occurred_on, status, description, category_id,
              payment_method_id, reconciled,
              created_at, updated_at
            )
            values (%s, %s, %s, %s, %s, %s, %s, %s, %s, now(), now())
            returning
              id, type, amount_cents, occurred_on, status,
              source_type, source_id, payment_method_id, reconciled,
              description, category_id, null::text as category_name, created_at, updated_at
            """,
            [
                int(account_id),
                str(t_type),
                int(cents),
                when,
                str(status),
                description,
                int(category_id) if category_id is not None else None,
                int(payment_method_id) if payment_method_id is not None else None,
                bool(reconciled),
            ],
        )
        return _row_to_transaction(cursor.fetchone())


def update_finance_transaction(
    *,
    account_id: int,
    transaction_id: int,
    t_type: str,
    amount_cents: int,
    occurred_on: str,
    status: str,
    description: str | None,
    category_id: int | None,
    payment_method_id: int | None = None,
    reconciled: bool = False,
) -> dict | None:
    if str(t_type) not in ("receita", "despesa"):
        raise ValueError("invalid_payload")
    if str(status) not in ("pendente", "pago", "cancelado"):
        raise ValueError("invalid_payload")
    cents = int(amount_cents)
    if cents <= 0 or cents > 10_000_000_000:
        raise ValueError("invalid_payload")
    if not occurred_on:
        raise ValueError("invalid_payload")

    with connection.cursor() as cursor:
        cursor.execute(
            """
            update public.finance_transactions
               set type = %s,
                   amount_cents = %s,
                   occurred_on = %s,
                   status = %s,
                   description = %s,
                   category_id = %s,
                   payment_method_id = %s,
                   reconciled = %s,
                   updated_at = now()
             where account_id = %s
               and id = %s
            returning
              id, type, amount_cents, occurred_on, status,
              source_type, source_id, payment_method_id, reconciled,
              description, category_id, null::text as category_name, created_at, updated_at
            """,
            [
                str(t_type),
                int(cents),
                str(occurred_on),
                str(status),
                description,
                int(category_id) if category_id is not None else None,
                int(payment_method_id) if payment_method_id is not None else None,
                bool(reconciled),
                int(account_id),
                int(transaction_id),
            ],
        )
        row = cursor.fetchone()
        return _row_to_transaction(row) if row else None


def delete_finance_transaction(*, account_id: int, transaction_id: int) -> bool:
    with connection.cursor() as cursor:
        cursor.execute(
            "delete from public.finance_transactions where account_id = %s and id = %s",
            [int(account_id), int(transaction_id)],
        )
        return cursor.rowcount > 0


def finance_summary(*, account_id: int, date_from: str | None, date_to: str | None) -> dict:
    with connection.cursor() as cursor:
        where = ["account_id = %s"]
        params: list[object] = [int(account_id)]
        if date_from:
            where.append("occurred_on >= %s")
            params.append(str(date_from))
        if date_to:
            where.append("occurred_on <= %s")
            params.append(str(date_to))

        cursor.execute(
            f"""
            select
              coalesce(sum(case when type = 'receita' and status != 'cancelado' then amount_cents else 0 end), 0) as income_cents,
              coalesce(sum(case when type = 'despesa' and status != 'cancelado' then amount_cents else 0 end), 0) as expense_cents
            from public.finance_transactions
            where {" and ".join(where)}
            """,
            params,
        )
        income_cents, expense_cents = cursor.fetchone()
        income = int(income_cents or 0)
        expense = int(expense_cents or 0)
        return {
            "incomeCents": income,
            "expenseCents": expense,
            "netCents": income - expense,
        }


def _add_months(d: date, months: int) -> date:
    year = d.year + (d.month - 1 + int(months)) // 12
    month = (d.month - 1 + int(months)) % 12 + 1
    if month == 12:
        first_next = date(year + 1, 1, 1)
    else:
        first_next = date(year, month + 1, 1)
    last_day = (first_next - timedelta(days=1)).day
    return date(year, month, min(d.day, last_day))


def upsert_sale_revenue(
    *,
    account_id: int,
    sale_id: int,
    amount_cents: int,
    occurred_on: str | None,
    payment_method_id: int | None,
) -> dict:
    return create_finance_transaction(
        account_id=int(account_id),
        t_type="receita",
        amount_cents=int(amount_cents),
        occurred_on=occurred_on,
        status="pago",
        description=None,
        category_id=None,
        source_type="sale",
        source_id=int(sale_id),
        payment_method_id=payment_method_id,
        reconciled=True,
    )


def _row_to_payment_method(row) -> dict:
    method_id, name, kind, is_active, created_at, updated_at = row
    return {
        "id": int(method_id),
        "name": str(name or ""),
        "kind": str(kind or "outro"),
        "isActive": bool(is_active),
        "createdAt": created_at.isoformat() if created_at else None,
        "updatedAt": updated_at.isoformat() if updated_at else None,
    }


def list_payment_methods(*, account_id: int, only_active: bool = True) -> list[dict]:
    with connection.cursor() as cursor:
        where = ["account_id = %s"]
        params: list[object] = [int(account_id)]
        if only_active:
            where.append("is_active = true")
        cursor.execute(
            f"""
            select id, name, kind, is_active, created_at, updated_at
            from public.finance_payment_methods
            where {" and ".join(where)}
            order by lower(name) asc, id asc
            """,
            params,
        )
        return [_row_to_payment_method(r) for r in cursor.fetchall()]


def create_payment_method(*, account_id: int, name: str, kind: str) -> dict:
    kind_value = str(kind)
    if kind_value not in (
        "pix",
        "dinheiro",
        "cartao_credito",
        "cartao_debito",
        "boleto",
        "transferencia",
        "outro",
    ):
        raise ValueError("invalid_payload")
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                insert into public.finance_payment_methods (account_id, name, kind, is_active, created_at, updated_at)
                values (%s, %s, %s, true, now(), now())
                returning id, name, kind, is_active, created_at, updated_at
                """,
                [int(account_id), str(name), kind_value],
            )
            return _row_to_payment_method(cursor.fetchone())
    except IntegrityError as exc:
        msg = str(exc).lower()
        if "finance_payment_methods_account_name_uidx" in msg:
            raise ValueError("payment_method_exists") from exc
        raise ValueError("invalid_payload") from exc


def set_payment_method_active(*, account_id: int, method_id: int, is_active: bool) -> dict | None:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            update public.finance_payment_methods
               set is_active = %s, updated_at = now()
             where account_id = %s and id = %s
            returning id, name, kind, is_active, created_at, updated_at
            """,
            [bool(is_active), int(account_id), int(method_id)],
        )
        row = cursor.fetchone()
        return _row_to_payment_method(row) if row else None


def _row_to_receivable(row) -> dict:
    (
        rec_id,
        source_type,
        source_id,
        installment_no,
        installments_total,
        due_on,
        amount_cents,
        status,
        paid_on,
        payment_method_id,
        created_at,
        updated_at,
    ) = row
    return {
        "id": int(rec_id),
        "sourceType": str(source_type or ""),
        "sourceId": int(source_id),
        "installmentNo": int(installment_no),
        "installmentsTotal": int(installments_total),
        "dueOn": due_on.isoformat() if due_on else None,
        "amountCents": int(amount_cents or 0),
        "status": str(status or "aberto"),
        "paidOn": paid_on.isoformat() if paid_on else None,
        "paymentMethodId": int(payment_method_id) if payment_method_id is not None else None,
        "createdAt": created_at.isoformat() if created_at else None,
        "updatedAt": updated_at.isoformat() if updated_at else None,
    }


def list_receivables(
    *,
    account_id: int,
    due_from: str | None,
    due_to: str | None,
    status: str | None,
    overdue_only: bool = False,
) -> list[dict]:
    with connection.cursor() as cursor:
        where = ["account_id = %s"]
        params: list[object] = [int(account_id)]
        if due_from:
            where.append("due_on >= %s")
            params.append(str(due_from))
        if due_to:
            where.append("due_on <= %s")
            params.append(str(due_to))
        if status in ("aberto", "pago", "cancelado"):
            where.append("status = %s")
            params.append(str(status))
        if overdue_only:
            where.append("status = 'aberto' and due_on < current_date")
        cursor.execute(
            f"""
            select
              id, source_type, source_id, installment_no, installments_total,
              due_on, amount_cents, status, paid_on, payment_method_id,
              created_at, updated_at
            from public.finance_receivables
            where {" and ".join(where)}
            order by due_on asc, id asc
            """,
            params,
        )
        return [_row_to_receivable(r) for r in cursor.fetchall()]


def create_sale_receivables(
    *,
    account_id: int,
    sale_id: int,
    purchased_on: date,
    total_amount_cents: int,
    installments_count: int,
    status: str,
    payment_method_id: int | None,
) -> list[dict]:
    count = max(1, min(60, int(installments_count)))
    cents = int(total_amount_cents)
    if cents <= 0:
        return []

    base = cents // count
    remainder = cents - (base * count)
    rows: list[dict] = []
    with connection.cursor() as cursor:
        for i in range(1, count + 1):
            amount = base + (1 if i <= remainder else 0)
            due = _add_months(purchased_on, i - 1)
            rec_status = "pago" if status == "pago" else "aberto"
            paid_on = purchased_on.isoformat() if rec_status == "pago" else None
            cursor.execute(
                """
                insert into public.finance_receivables (
                  account_id, source_type, source_id, installment_no, installments_total,
                  due_on, amount_cents, status, paid_on, payment_method_id, created_at, updated_at
                )
                values (%s, 'sale', %s, %s, %s, %s, %s, %s, %s, %s, now(), now())
                on conflict do nothing
                returning
                  id, source_type, source_id, installment_no, installments_total,
                  due_on, amount_cents, status, paid_on, payment_method_id, created_at, updated_at
                """,
                [
                    int(account_id),
                    int(sale_id),
                    int(i),
                    int(count),
                    due.isoformat(),
                    int(amount),
                    rec_status,
                    paid_on,
                    int(payment_method_id) if payment_method_id is not None else None,
                ],
            )
            row = cursor.fetchone()
            if row:
                rows.append(_row_to_receivable(row))
    return rows


def pay_receivable(
    *,
    account_id: int,
    receivable_id: int,
    paid_on: str | None,
    payment_method_id: int | None,
) -> dict | None:
    when = str(paid_on or "") or date.today().isoformat()
    with connection.cursor() as cursor:
        cursor.execute(
            """
            update public.finance_receivables
               set status = 'pago',
                   paid_on = %s,
                   payment_method_id = %s,
                   updated_at = now()
             where account_id = %s and id = %s
            returning
              id, source_type, source_id, installment_no, installments_total,
              due_on, amount_cents, status, paid_on, payment_method_id, created_at, updated_at
            """,
            [
                str(when),
                int(payment_method_id) if payment_method_id is not None else None,
                int(account_id),
                int(receivable_id),
            ],
        )
        row = cursor.fetchone()
        if not row:
            return None
        rec = _row_to_receivable(row)

    create_finance_transaction(
        account_id=int(account_id),
        t_type="receita",
        amount_cents=int(rec["amountCents"]),
        occurred_on=str(when),
        status="pago",
        description=None,
        category_id=None,
        source_type="receivable",
        source_id=int(receivable_id),
        payment_method_id=payment_method_id,
        reconciled=True,
    )
    return rec


def _row_to_payable(row) -> dict:
    (
        pay_id,
        due_on,
        amount_cents,
        status,
        paid_on,
        payment_method_id,
        description,
        category_id,
        category_name,
        created_at,
        updated_at,
    ) = row
    return {
        "id": int(pay_id),
        "dueOn": due_on.isoformat() if due_on else None,
        "amountCents": int(amount_cents or 0),
        "status": str(status or "aberto"),
        "paidOn": paid_on.isoformat() if paid_on else None,
        "paymentMethodId": int(payment_method_id) if payment_method_id is not None else None,
        "description": str(description) if description else None,
        "category": (
            {"id": int(category_id), "name": str(category_name or "")}
            if category_id is not None
            else None
        ),
        "createdAt": created_at.isoformat() if created_at else None,
        "updatedAt": updated_at.isoformat() if updated_at else None,
    }


def list_payables(
    *,
    account_id: int,
    due_from: str | None,
    due_to: str | None,
    status: str | None,
) -> list[dict]:
    with connection.cursor() as cursor:
        where = ["p.account_id = %s"]
        params: list[object] = [int(account_id)]
        if due_from:
            where.append("p.due_on >= %s")
            params.append(str(due_from))
        if due_to:
            where.append("p.due_on <= %s")
            params.append(str(due_to))
        if status in ("aberto", "pago", "cancelado"):
            where.append("p.status = %s")
            params.append(str(status))
        cursor.execute(
            f"""
            select
              p.id, p.due_on, p.amount_cents, p.status, p.paid_on, p.payment_method_id,
              p.description, c.id as category_id, c.name as category_name, p.created_at, p.updated_at
            from public.finance_payables p
            left join public.finance_categories c
              on c.id = p.category_id and c.account_id = p.account_id
            where {" and ".join(where)}
            order by p.due_on asc, p.id asc
            """,
            params,
        )
        return [_row_to_payable(r) for r in cursor.fetchall()]


def create_payable(
    *,
    account_id: int,
    amount_cents: int,
    due_on: str | None,
    status: str,
    description: str | None,
    category_id: int | None,
    payment_method_id: int | None,
) -> dict:
    if str(status) not in ("aberto", "pago", "cancelado"):
        raise ValueError("invalid_payload")
    cents = int(amount_cents)
    if cents <= 0:
        raise ValueError("invalid_payload")
    when = str(due_on or "") or date.today().isoformat()
    with connection.cursor() as cursor:
        cursor.execute(
            """
            insert into public.finance_payables (
              account_id, category_id, description, due_on, amount_cents, status, paid_on, payment_method_id, created_at, updated_at
            )
            values (%s, %s, %s, %s, %s, %s, %s, %s, now(), now())
            returning id, due_on, amount_cents, status, paid_on, payment_method_id, description,
                      category_id, null::text as category_name, created_at, updated_at
            """,
            [
                int(account_id),
                int(category_id) if category_id is not None else None,
                description,
                when,
                int(cents),
                str(status),
                when if status == "pago" else None,
                int(payment_method_id) if payment_method_id is not None else None,
            ],
        )
        payable = _row_to_payable(cursor.fetchone())

    if payable["status"] == "pago":
        create_finance_transaction(
            account_id=int(account_id),
            t_type="despesa",
            amount_cents=int(payable["amountCents"]),
            occurred_on=str(payable["paidOn"] or when),
            status="pago",
            description=payable["description"],
            category_id=(payable["category"]["id"] if payable["category"] else None),
            source_type="payable",
            source_id=int(payable["id"]),
            payment_method_id=payment_method_id,
            reconciled=True,
        )

    return payable


def pay_payable(
    *,
    account_id: int,
    payable_id: int,
    paid_on: str | None,
    payment_method_id: int | None,
) -> dict | None:
    when = str(paid_on or "") or date.today().isoformat()
    with connection.cursor() as cursor:
        cursor.execute(
            """
            update public.finance_payables
               set status = 'pago',
                   paid_on = %s,
                   payment_method_id = %s,
                   updated_at = now()
             where account_id = %s and id = %s
            returning id, due_on, amount_cents, status, paid_on, payment_method_id, description,
                      category_id, null::text as category_name, created_at, updated_at
            """,
            [
                str(when),
                int(payment_method_id) if payment_method_id is not None else None,
                int(account_id),
                int(payable_id),
            ],
        )
        row = cursor.fetchone()
        if not row:
            return None
        payable = _row_to_payable(row)

    create_finance_transaction(
        account_id=int(account_id),
        t_type="despesa",
        amount_cents=int(payable["amountCents"]),
        occurred_on=str(when),
        status="pago",
        description=payable["description"],
        category_id=(payable["category"]["id"] if payable["category"] else None),
        source_type="payable",
        source_id=int(payable_id),
        payment_method_id=payment_method_id,
        reconciled=True,
    )
    return payable
