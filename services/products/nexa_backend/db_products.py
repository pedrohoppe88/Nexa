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
  promotional_price_cents,
  weight_grams,
  variations,
  lot_number,
  expiration_date,
  origin,
  technical_spec,
  images,
  is_kit,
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
        promotional_price_cents,
        weight_grams,
        variations,
        lot_number,
        expiration_date,
        origin,
        technical_spec,
        images,
        is_kit,
        created_at,
        updated_at,
    ) = row

    price = int(price_cents or 0)
    cost = int(cost_cents or 0)
    margin_cents = price - cost
    margin_percentage = (margin_cents / price * 100) if price > 0 else 0

    return {
        "id": int(product_id),
        "name": str(name or ""),
        "sku": str(sku) if sku else None,
        "barcode": str(barcode) if barcode else None,
        "description": str(description) if description else None,
        "category": str(category) if category else None,
        "unit": str(unit or "un"),
        "priceCents": price,
        "costCents": cost,
        "marginCents": margin_cents,
        "marginPercentage": float(round(margin_percentage, 2)),
        "stockQuantity": float(_to_decimal(stock_quantity)),
        "stockMin": float(_to_decimal(stock_min)),
        "status": str(status or "ativo"),
        "promotionalPriceCents": int(promotional_price_cents or 0),
        "weightGrams": int(weight_grams or 0),
        "variations": variations if variations else {},
        "lotNumber": str(lot_number) if lot_number else None,
        "expirationDate": expiration_date.isoformat() if expiration_date else None,
        "origin": str(origin) if origin else None,
        "technicalSpec": str(technical_spec) if technical_spec else None,
        "images": images if images else [],
        "isKit": bool(is_kit),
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
    promotional_price_cents: int = 0,
    weight_grams: int = 0,
    variations: dict | None = None,
    lot_number: str | None = None,
    expiration_date: str | None = None,
    origin: str | None = None,
    technical_spec: str | None = None,
    images: list[str] | None = None,
    is_kit: bool = False,
) -> dict:
    with connection.cursor() as cursor:
        try:
            import json
            cursor.execute(
                f"""
                insert into public.products (
                  account_id, name, sku, barcode, description, category,
                  unit, price_cents, cost_cents, stock_quantity, stock_min,
                  status, promotional_price_cents, weight_grams, variations,
                  lot_number, expiration_date, origin, technical_spec, images,
                  is_kit, created_at, updated_at
                )
                values (
                  %s, %s, %s, %s, %s, %s,
                  %s, %s, %s, %s, %s,
                  %s, %s, %s, %s,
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
                    int(promotional_price_cents),
                    int(weight_grams),
                    json.dumps(variations or {}),
                    lot_number,
                    expiration_date,
                    origin,
                    technical_spec,
                    images or [],
                    bool(is_kit),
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
    promotional_price_cents: int = 0,
    weight_grams: int = 0,
    variations: dict | None = None,
    lot_number: str | None = None,
    expiration_date: str | None = None,
    origin: str | None = None,
    technical_spec: str | None = None,
    images: list[str] | None = None,
    is_kit: bool = False,
) -> dict | None:
    with connection.cursor() as cursor:
        try:
            import json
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
                  promotional_price_cents = %s,
                  weight_grams = %s,
                  variations = %s,
                  lot_number = %s,
                  expiration_date = %s,
                  origin = %s,
                  technical_spec = %s,
                  images = %s,
                  is_kit = %s,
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
                    int(promotional_price_cents),
                    int(weight_grams),
                    json.dumps(variations or {}),
                    lot_number,
                    expiration_date,
                    origin,
                    technical_spec,
                    images or [],
                    bool(is_kit),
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
