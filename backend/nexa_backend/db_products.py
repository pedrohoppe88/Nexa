from decimal import Decimal, InvalidOperation
from uuid import uuid4

from django.db import IntegrityError, connection, transaction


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


def list_products(
    *,
    account_id: int,
    page: int,
    page_size: int,
    query: str | None,
    status: str | None,
    category: str | None,
) -> dict:
    filters = ["account_id = %s"]
    params: list[object] = [int(account_id)]

    if query:
        search = f"%{query.lower()}%"
        filters.append(
            """
            (
              lower(name) like %s
              or lower(coalesce(sku, '')) like %s
              or lower(coalesce(barcode, '')) like %s
              or lower(coalesce(category, '')) like %s
            )
            """
        )
        params.extend([search] * 4)
    if status:
        filters.append("status = %s")
        params.append(status)
    if category:
        filters.append("category = %s")
        params.append(category)

    filter_sql = " and ".join(filters)
    offset = (page - 1) * page_size

    with connection.cursor() as cursor:
        cursor.execute(
            """
            select
              count(*)::int,
              count(*) filter (where status = 'ativo')::int,
              count(*) filter (where status = 'inativo')::int,
              count(*) filter (where status = 'ativo' and stock_quantity <= 0)::int,
              count(*) filter (
                where status = 'ativo'
                  and stock_quantity > 0
                  and stock_quantity <= stock_min
              )::int,
              count(*) filter (
                where status = 'ativo'
                  and stock_min > 0
                  and stock_quantity > stock_min
                  and stock_quantity <= stock_min * 2
              )::int,
              coalesce(sum(cost_cents * stock_quantity), 0)::bigint
            from public.products
            where account_id = %s
            """,
            [int(account_id)],
        )
        (
            _,
            active_items,
            inactive_items,
            critical_stock,
            low_stock,
            medium_stock,
            stock_value_cents,
        ) = cursor.fetchone()

        cursor.execute(
            f"select count(*)::int from public.products where {filter_sql}",
            params,
        )
        total_items = int(cursor.fetchone()[0])

        cursor.execute(
            f"""
            select distinct category
            from public.products
            where account_id = %s and category is not null
            order by category asc
            """,
            [int(account_id)],
        )
        categories = [str(row[0]) for row in cursor.fetchall()]

        cursor.execute(
            f"""
            select {PRODUCT_COLUMNS}
            from public.products
            where {filter_sql}
            order by lower(name) asc, id asc
            limit %s offset %s
            """,
            [*params, int(page_size), int(offset)],
        )
        products = [_row_to_product(row) for row in cursor.fetchall()]

    total_pages = (total_items + page_size - 1) // page_size
    return {
        "products": products,
        "pagination": {
            "page": page,
            "pageSize": page_size,
            "totalItems": total_items,
            "totalPages": total_pages,
            "statusCounts": {
                "active": int(active_items),
                "inactive": int(inactive_items),
            },
            "stockCounts": {
                "critical": int(critical_stock),
                "low": int(low_stock),
                "medium": int(medium_stock),
            },
            "stockValueCents": int(stock_value_cents),
        },
        "categories": categories,
    }


def list_product_options(*, account_id: int) -> list[dict]:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            select id, name, unit
            from public.products
            where account_id = %s
              and status = 'ativo'
            order by lower(name) asc, id asc
            """,
            [int(account_id)],
        )
        return [
            {"id": int(product_id), "name": str(name), "unit": str(unit)}
            for product_id, name, unit in cursor.fetchall()
        ]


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
    with transaction.atomic():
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
            product = _row_to_product(row)
            initial_quantity = _to_decimal(stock_quantity)
            if initial_quantity > 0:
                cursor.execute(
                    """
                    INSERT INTO public.product_batches (
                        account_id, product_id, batch_number, expiration_date,
                        quantity, reserved_quantity, supplier_origin
                    )
                    VALUES (%s, %s, %s, %s, %s, 0, %s)
                    RETURNING id
                    """,
                    [
                        int(account_id),
                        product["id"],
                        lot_number or f"ESTOQUE-INICIAL-{product['id']}",
                        expiration_date or None,
                        str(initial_quantity),
                        origin or None,
                    ],
                )
                batch_id = cursor.fetchone()[0]
                cursor.execute(
                    """
                    INSERT INTO public.inventory_movements (
                        account_id, product_id, batch_id, type, quantity, reason
                    )
                    VALUES (%s, %s, %s, 'entrada', %s, %s)
                    """,
                    [
                        int(account_id),
                        product["id"],
                        batch_id,
                        str(initial_quantity),
                        "Estoque inicial informado no cadastro do produto",
                    ],
                )
            return product


def _reconcile_product_batches(
    cursor,
    *,
    account_id: int,
    product_id: int,
    stock_quantity: Decimal,
    expiration_date: str | None,
    origin: str | None,
) -> None:
    target_quantity = _to_decimal(stock_quantity)
    if target_quantity < 0:
        raise ValueError("O estoque atual não pode ser negativo.")

    cursor.execute(
        """
        SELECT id, quantity, reserved_quantity
        FROM public.product_batches
        WHERE account_id = %s AND product_id = %s
        ORDER BY expiration_date ASC NULLS LAST, created_at ASC, id ASC
        FOR UPDATE
        """,
        [int(account_id), int(product_id)],
    )
    batches = cursor.fetchall()
    current_quantity = sum((_to_decimal(batch[1]) for batch in batches), Decimal("0"))
    difference = target_quantity - current_quantity

    if difference > 0:
        cursor.execute(
            """
            INSERT INTO public.product_batches (
                account_id, product_id, batch_number, expiration_date,
                quantity, reserved_quantity, supplier_origin
            )
            VALUES (%s, %s, %s, %s, %s, 0, %s)
            RETURNING id
            """,
            [
                int(account_id),
                int(product_id),
                f"AJUSTE-{product_id}-{uuid4().hex[:12].upper()}",
                expiration_date or None,
                str(difference),
                origin or None,
            ],
        )
        batch_id = cursor.fetchone()[0]
        cursor.execute(
            """
            INSERT INTO public.inventory_movements (
                account_id, product_id, batch_id, type, quantity, reason
            )
            VALUES (%s, %s, %s, 'ajuste_manual', %s, %s)
            """,
            [
                int(account_id),
                int(product_id),
                batch_id,
                str(difference),
                "Ajuste de estoque pelo cadastro do produto",
            ],
        )
        return

    remaining = -difference
    for batch_id, quantity, reserved_quantity in batches:
        available_quantity = _to_decimal(quantity) - _to_decimal(reserved_quantity)
        reduction = min(remaining, max(available_quantity, Decimal("0")))
        if reduction <= 0:
            continue

        cursor.execute(
            """
            UPDATE public.product_batches
            SET quantity = quantity - %s, updated_at = now()
            WHERE id = %s AND account_id = %s
            """,
            [str(reduction), int(batch_id), int(account_id)],
        )
        cursor.execute(
            """
            INSERT INTO public.inventory_movements (
                account_id, product_id, batch_id, type, quantity, reason
            )
            VALUES (%s, %s, %s, 'ajuste_manual', %s, %s)
            """,
            [
                int(account_id),
                int(product_id),
                int(batch_id),
                str(-reduction),
                "Ajuste de estoque pelo cadastro do produto",
            ],
        )
        remaining -= reduction
        if remaining <= 0:
            return

    if remaining > 0:
        raise ValueError(
            "O estoque informado não pode ser menor que a quantidade reservada em pedidos B2B."
        )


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
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT id
                FROM public.products
                WHERE account_id = %s AND id = %s
                FOR UPDATE
                """,
                [int(account_id), int(product_id)],
            )
            if not cursor.fetchone():
                return None

            _reconcile_product_batches(
                cursor,
                account_id=account_id,
                product_id=product_id,
                stock_quantity=stock_quantity,
                expiration_date=expiration_date,
                origin=origin,
            )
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
