from decimal import Decimal, InvalidOperation

from django.db import IntegrityError, connection


PRODUCT_COLUMNS = """
  id,
  name,
  sku,
  barcode,
  description,
  category,
  unit,
  price_cents,
  cost_cents,
  stock_quantity,
  stock_min,
  status,
  created_at,
  updated_at
"""


def _to_decimal(value) -> Decimal:
    if value is None:
        return Decimal("0")
    if isinstance(value, Decimal):
        return value
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        return Decimal("0")


def _row_to_product(row) -> dict:
    (
        product_id,
        name,
        sku,
        barcode,
        description,
        category,
        unit,
        price_cents,
        cost_cents,
        stock_quantity,
        stock_min,
        status,
        created_at,
        updated_at,
    ) = row
    return {
        "id": int(product_id),
        "name": str(name or ""),
        "sku": str(sku) if sku else None,
        "barcode": str(barcode) if barcode else None,
        "description": str(description) if description else None,
        "category": str(category) if category else None,
        "unit": str(unit or "un"),
        "priceCents": int(price_cents or 0),
        "costCents": int(cost_cents or 0),
        "stockQuantity": float(_to_decimal(stock_quantity)),
        "stockMin": float(_to_decimal(stock_min)),
        "status": str(status or "ativo"),
        "createdAt": created_at.isoformat() if created_at else None,
        "updatedAt": updated_at.isoformat() if updated_at else None,
    }


def list_products(*, account_id: int) -> list[dict]:
    with connection.cursor() as cursor:
        cursor.execute(
            f"""
            select {PRODUCT_COLUMNS}
            from public.products
            where account_id = %s
            order by lower(name) asc, id asc
            """,
            [int(account_id)],
        )
        return [_row_to_product(row) for row in cursor.fetchall()]


def get_product(*, account_id: int, product_id: int) -> dict | None:
    with connection.cursor() as cursor:
        cursor.execute(
            f"""
            select {PRODUCT_COLUMNS}
            from public.products
            where account_id = %s
              and id = %s
            """,
            [int(account_id), int(product_id)],
        )
        row = cursor.fetchone()
        return _row_to_product(row) if row else None


def _map_integrity_error(exc: IntegrityError) -> ValueError:
    msg = str(exc).lower()
    if "products_account_sku_uidx" in msg:
        return ValueError("sku_exists")
    if "products_account_barcode_uidx" in msg:
        return ValueError("barcode_exists")
    return ValueError("invalid_payload")


def create_product(
    *,
    account_id: int,
    name: str,
    sku: str | None,
    barcode: str | None,
    description: str | None,
    category: str | None,
    unit: str,
    price_cents: int,
    cost_cents: int,
    stock_quantity: Decimal,
    stock_min: Decimal,
    status: str,
) -> dict:
    with connection.cursor() as cursor:
        try:
            cursor.execute(
                f"""
                insert into public.products (
                  account_id, name, sku, barcode, description, category,
                  unit, price_cents, cost_cents, stock_quantity, stock_min,
                  status, created_at, updated_at
                )
                values (
                  %s, %s, %s, %s, %s, %s,
                  %s, %s, %s, %s, %s,
                  %s, now(), now()
                )
                returning {PRODUCT_COLUMNS}
                """,
                [
                    int(account_id),
                    str(name),
                    sku,
                    barcode,
                    description,
                    category,
                    str(unit),
                    int(price_cents),
                    int(cost_cents),
                    str(_to_decimal(stock_quantity)),
                    str(_to_decimal(stock_min)),
                    str(status),
                ],
            )
        except IntegrityError as exc:
            raise _map_integrity_error(exc) from exc
        row = cursor.fetchone()
        return _row_to_product(row)


def update_product(
    *,
    account_id: int,
    product_id: int,
    name: str,
    sku: str | None,
    barcode: str | None,
    description: str | None,
    category: str | None,
    unit: str,
    price_cents: int,
    cost_cents: int,
    stock_quantity: Decimal,
    stock_min: Decimal,
    status: str,
) -> dict | None:
    with connection.cursor() as cursor:
        try:
            cursor.execute(
                f"""
                update public.products
                set
                  name = %s,
                  sku = %s,
                  barcode = %s,
                  description = %s,
                  category = %s,
                  unit = %s,
                  price_cents = %s,
                  cost_cents = %s,
                  stock_quantity = %s,
                  stock_min = %s,
                  status = %s,
                  updated_at = now()
                where account_id = %s
                  and id = %s
                returning {PRODUCT_COLUMNS}
                """,
                [
                    str(name),
                    sku,
                    barcode,
                    description,
                    category,
                    str(unit),
                    int(price_cents),
                    int(cost_cents),
                    str(_to_decimal(stock_quantity)),
                    str(_to_decimal(stock_min)),
                    str(status),
                    int(account_id),
                    int(product_id),
                ],
            )
        except IntegrityError as exc:
            raise _map_integrity_error(exc) from exc
        row = cursor.fetchone()
        return _row_to_product(row) if row else None


def delete_product(*, account_id: int, product_id: int) -> bool:
    with connection.cursor() as cursor:
        cursor.execute(
            "delete from public.products where account_id = %s and id = %s",
            [int(account_id), int(product_id)],
        )
        return bool(cursor.rowcount and int(cursor.rowcount) > 0)
