import json
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List, Optional
from django.db import connection, transaction


def _to_decimal(val) -> Decimal:
    if val is None:
        return Decimal("0")
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except (InvalidOperation, ValueError):
        return Decimal("0")


# ==========================================
# GESTÃO DE LOTES (INVENTORY BATCHES)
# ==========================================

def list_batches(account_id: int, product_id: Optional[int] = None) -> List[Dict[str, Any]]:
    query = """
        SELECT 
            b.id,
            b.product_id,
            p.name as product_name,
            p.unit as product_unit,
            b.batch_number,
            b.harvest_year,
            to_char(b.expiration_date, 'YYYY-MM-DD') as expiration_date,
            b.location,
            b.quantity,
            b.reserved_quantity,
            (b.quantity - b.reserved_quantity) as free_quantity,
            b.supplier_origin,
            to_char(b.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
        FROM public.product_batches b
        JOIN public.products p ON p.id = b.product_id AND p.account_id = b.account_id
        WHERE b.account_id = %s
    """
    params: List[Any] = [account_id]
    if product_id is not None:
        query += " AND b.product_id = %s"
        params.append(product_id)

    query += " ORDER BY b.expiration_date ASC NULLS LAST, b.id ASC"

    with connection.cursor() as cursor:
        cursor.execute(query, params)
        rows = cursor.fetchall()

    batches = []
    for r in rows:
        batches.append({
            "id": r[0],
            "productId": r[1],
            "productName": r[2],
            "productUnit": r[3],
            "batchNumber": r[4],
            "harvestYear": r[5],
            "expirationDate": r[6],
            "location": r[7],
            "quantity": float(r[8]),
            "reservedQuantity": float(r[9]),
            "freeQuantity": float(r[10]),
            "supplierOrigin": r[11],
            "createdAt": r[12],
        })
    return batches


def create_batch(
    account_id: int,
    product_id: int,
    batch_number: str,
    quantity: float,
    expiration_date: Optional[str] = None,
    supplier_origin: Optional[str] = None,
    location: Optional[str] = None,
    harvest_year: Optional[int] = None,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    with transaction.atomic():
        with connection.cursor() as cursor:
            # 1. Inserir lote
            cursor.execute(
                """
                INSERT INTO public.product_batches (
                    account_id, product_id, batch_number, quantity, reserved_quantity,
                    expiration_date, supplier_origin, location, harvest_year
                )
                VALUES (%s, %s, %s, %s, 0, %s, %s, %s, %s)
                RETURNING id, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
                """,
                [
                    account_id,
                    product_id,
                    batch_number.strip(),
                    quantity,
                    expiration_date or None,
                    supplier_origin or None,
                    location or None,
                    harvest_year or None,
                ],
            )
            row = cursor.fetchone()
            batch_id, created_at = row[0], row[1]

            # 2. Atualizar saldo agregado no produto principal
            cursor.execute(
                """
                UPDATE public.products
                SET stock_quantity = stock_quantity + %s,
                    updated_at = now()
                WHERE id = %s AND account_id = %s
                """,
                [quantity, product_id, account_id],
            )

            # 3. Registrar no Ledger imutável (Kardex)
            cursor.execute(
                """
                INSERT INTO public.inventory_movements (
                    account_id, product_id, batch_id, type, quantity, reason, user_id
                )
                VALUES (%s, %s, %s, 'entrada', %s, 'Entrada de lote físico B2B', %s)
                """,
                [account_id, product_id, batch_id, quantity, user_id],
            )

    return {
        "id": batch_id,
        "productId": product_id,
        "batchNumber": batch_number,
        "quantity": quantity,
        "reservedQuantity": 0.0,
        "freeQuantity": quantity,
        "expirationDate": expiration_date,
        "supplierOrigin": supplier_origin,
        "createdAt": created_at,
    }


# ==========================================
# VITRINE COMERCIAL B2B (PORTAL DO CLIENTE)
# ==========================================

def get_b2b_showcase(account_id: int) -> List[Dict[str, Any]]:
    """
    Lista produtos com catálogo comercial seguro para clientes compradores:
    - Oculta custos e margens de lucro internas.
    - Exibe saldo disponível somado de lotes não expirados.
    """
    query = """
        SELECT 
            p.id,
            p.name,
            p.sku,
            p.category,
            p.unit,
            p.price_cents,
            p.description,
            p.technical_spec,
            COALESCE(SUM(GREATEST(0, b.quantity - b.reserved_quantity)), 0) as available_stock
        FROM public.products p
        LEFT JOIN public.product_batches b 
            ON b.product_id = p.id 
            AND b.account_id = p.account_id
            AND (b.expiration_date IS NULL OR b.expiration_date >= CURRENT_DATE)
        WHERE p.account_id = %s 
          AND p.status = 'ativo'
        GROUP BY p.id, p.name, p.sku, p.category, p.unit, p.price_cents, p.description, p.technical_spec
        ORDER BY p.name ASC
    """
    with connection.cursor() as cursor:
        cursor.execute(query, [account_id])
        rows = cursor.fetchall()

    items = []
    for r in rows:
        items.append({
            "id": r[0],
            "name": r[1],
            "sku": r[2],
            "category": r[3],
            "unit": r[4],
            "priceCents": int(r[5]),
            "description": r[6],
            "technicalSpec": r[7],
            "availableStock": float(r[8]),
        })
    return items


# ==========================================
# ORDENS DE SAÍDA / REQUISIÇÃO B2B
# ==========================================

def create_b2b_order(
    account_id: int,
    client_id: int,
    items: List[Dict[str, Any]],
    origin: str = "PORTAL",
    notes: str = "",
) -> Dict[str, Any]:
    """
    Cria uma nova ordem B2B em status AGUARDANDO_APROVACAO com congelamento de preços.
    """
    if not items:
        raise ValueError("A ordem deve conter ao menos um item.")

    with transaction.atomic():
        with connection.cursor() as cursor:
            # 1. Congelar preços unitários de cada produto
            total_cents = 0
            validated_items = []

            for it in items:
                product_id = int(it["productId"])
                qty = _to_decimal(it["quantity"])
                if qty <= Decimal("0"):
                    raise ValueError(f"Quantidade inválida para o produto {product_id}.")

                cursor.execute(
                    """
                    SELECT price_cents, name 
                    FROM public.products 
                    WHERE id = %s AND account_id = %s AND status = 'ativo'
                    """,
                    [product_id, account_id],
                )
                prod = cursor.fetchone()
                if not prod:
                    raise ValueError(f"Produto {product_id} não encontrado ou inativo.")

                price_cents = int(prod[0])
                product_name = prod[1]
                subtotal = int(price_cents * qty)
                total_cents += subtotal

                validated_items.append({
                    "productId": product_id,
                    "productName": product_name,
                    "quantity": float(qty),
                    "unitPriceCents": price_cents,
                })

            # 2. Inserir ordem de saída
            cursor.execute(
                """
                INSERT INTO public.b2b_orders (
                    account_id, client_id, origin, status, total_cents, notes
                )
                VALUES (%s, %s, %s, 'AGUARDANDO_APROVACAO', %s, %s)
                RETURNING id, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
                """,
                [account_id, client_id, origin, total_cents, notes.strip() or None],
            )
            order_row = cursor.fetchone()
            order_id, created_at = order_row[0], order_row[1]

            # 3. Inserir itens da ordem
            for vit in validated_items:
                cursor.execute(
                    """
                    INSERT INTO public.b2b_order_items (
                        order_id, product_id, quantity, unit_price_cents
                    )
                    VALUES (%s, %s, %s, %s)
                    """,
                    [order_id, vit["productId"], vit["quantity"], vit["unitPriceCents"]],
                )

    return {
        "id": order_id,
        "clientId": client_id,
        "origin": origin,
        "status": "AGUARDANDO_APROVACAO",
        "totalCents": total_cents,
        "notes": notes,
        "items": validated_items,
        "createdAt": created_at,
    }


def list_b2b_orders(
    account_id: int,
    client_id: Optional[int] = None,
    status: Optional[str] = None,
) -> List[Dict[str, Any]]:
    query = """
        SELECT 
            o.id,
            o.client_id,
            c.name as client_name,
            c.email as client_email,
            o.origin,
            o.status,
            o.total_cents,
            o.notes,
            o.payment_status,
            to_char(o.paid_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as paid_at,
            COUNT(i.id) as items_count,
            to_char(o.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
            d.tracking_code,
            d.carrier
        FROM public.b2b_orders o
        JOIN public.clients c ON c.id = o.client_id AND c.account_id = o.account_id
        LEFT JOIN public.b2b_order_items i ON i.order_id = o.id
        LEFT JOIN public.b2b_dispatches d ON d.order_id = o.id
        WHERE o.account_id = %s
    """
    params: List[Any] = [account_id]
    if client_id is not None:
        query += " AND o.client_id = %s"
        params.append(client_id)
    if status is not None:
        query += " AND o.status = %s"
        params.append(status)

    query += " GROUP BY o.id, c.name, c.email, d.tracking_code, d.carrier ORDER BY o.id DESC"

    with connection.cursor() as cursor:
        cursor.execute(query, params)
        rows = cursor.fetchall()

    orders = []
    for r in rows:
        orders.append({
            "id": r[0],
            "clientId": r[1],
            "clientName": r[2],
            "clientEmail": r[3],
            "origin": r[4],
            "status": r[5],
            "totalCents": int(r[6]),
            "notes": r[7],
            "paymentStatus": r[8],
            "paidAt": r[9],
            "itemsCount": int(r[10]),
            "createdAt": r[11],
            "trackingCode": r[12],
            "carrier": r[13],
        })
    return orders


def get_b2b_order(account_id: int, order_id: int) -> Optional[Dict[str, Any]]:
    with connection.cursor() as cursor:
        # Cabeçalho da ordem
        cursor.execute(
            """
            SELECT 
                o.id,
                o.client_id,
                c.name as client_name,
                c.email as client_email,
                c.cpf_cnpj,
                c.phone,
                o.origin,
                o.status,
                o.total_cents,
                o.notes,
                o.payment_status,
                o.sale_purchase_id,
                to_char(o.paid_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as paid_at,
                to_char(o.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at,
                to_char(o.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as updated_at
            FROM public.b2b_orders o
            JOIN public.clients c ON c.id = o.client_id AND c.account_id = o.account_id
            WHERE o.id = %s AND o.account_id = %s
            """,
            [order_id, account_id],
        )
        ord_row = cursor.fetchone()
        if not ord_row:
            return None

        # Itens com lotes
        cursor.execute(
            """
            SELECT 
                i.id,
                i.product_id,
                p.name as product_name,
                p.unit as product_unit,
                i.batch_id,
                b.batch_number,
                to_char(b.expiration_date, 'YYYY-MM-DD') as batch_expiration,
                i.quantity,
                i.unit_price_cents
            FROM public.b2b_order_items i
            JOIN public.products p ON p.id = i.product_id
            LEFT JOIN public.product_batches b ON b.id = i.batch_id
            WHERE i.order_id = %s
            ORDER BY i.id ASC
            """,
            [order_id],
        )
        item_rows = cursor.fetchall()
        items = []
        for ir in item_rows:
            items.append({
                "id": ir[0],
                "productId": ir[1],
                "productName": ir[2],
                "productUnit": ir[3],
                "batchId": ir[4],
                "batchNumber": ir[5],
                "batchExpiration": ir[6],
                "quantity": float(ir[7]),
                "unitPriceCents": int(ir[8]),
                "totalItemCents": int(Decimal(str(ir[7])) * Decimal(str(ir[8]))),
            })

        # Despacho se houver
        cursor.execute(
            """
            SELECT 
                id, carrier, tracking_code, qr_code_data,
                to_char(dispatched_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as dispatched_at,
                notes
            FROM public.b2b_dispatches
            WHERE order_id = %s
            """,
            [order_id],
        )
        disp_row = cursor.fetchone()
        dispatch = None
        if disp_row:
            dispatch = {
                "id": disp_row[0],
                "carrier": disp_row[1],
                "trackingCode": disp_row[2],
                "qrCodeData": disp_row[3],
                "dispatchedAt": disp_row[4],
                "notes": disp_row[5],
            }

    return {
        "id": ord_row[0],
        "clientId": ord_row[1],
        "clientName": ord_row[2],
        "clientEmail": ord_row[3],
        "clientCpfCnpj": ord_row[4],
        "clientPhone": ord_row[5],
        "origin": ord_row[6],
        "status": ord_row[7],
        "totalCents": int(ord_row[8]),
        "notes": ord_row[9],
        "paymentStatus": ord_row[10],
        "salePurchaseId": int(ord_row[11]) if ord_row[11] is not None else None,
        "paidAt": ord_row[12],
        "createdAt": ord_row[13],
        "updatedAt": ord_row[14],
        "items": items,
        "dispatch": dispatch,
    }


# ==========================================
# MOTOR FEFO E APROVAÇÃO ATÔMICA
# ==========================================

def approve_b2b_order_fefo(account_id: int, order_id: int, user_id: Optional[int] = None) -> Dict[str, Any]:
    """
    Aprova a ordem B2B e realiza a alocação e reserva FEFO atômica com bloqueio pessimista (SELECT ... FOR UPDATE).
    """
    with transaction.atomic():
        with connection.cursor() as cursor:
            # 1. Bloqueia a ordem para evitar processamento concorrente
            cursor.execute(
                """
                SELECT status 
                FROM public.b2b_orders 
                WHERE id = %s AND account_id = %s 
                FOR UPDATE
                """,
                [order_id, account_id],
            )
            row = cursor.fetchone()
            if not row:
                raise ValueError("Ordem não encontrada.")
            if row[0] != "AGUARDANDO_APROVACAO":
                raise ValueError(f"Ordem não pode ser aprovada no status atual ({row[0]}).")

            # 2. Carrega itens da ordem
            cursor.execute(
                """
                SELECT id, product_id, quantity 
                FROM public.b2b_order_items 
                WHERE order_id = %s
                """,
                [order_id],
            )
            items = cursor.fetchall()

            # 3. Alocação FEFO para cada item
            for it in items:
                item_id, product_id, needed_qty = it[0], it[1], Decimal(str(it[2]))

                # Buscar lotes elegíveis com bloqueio pessimista
                cursor.execute(
                    """
                    SELECT id, batch_number, quantity, reserved_quantity, (quantity - reserved_quantity) as free_qty
                    FROM public.product_batches
                    WHERE account_id = %s 
                      AND product_id = %s
                      AND (quantity - reserved_quantity) > 0
                      AND (expiration_date IS NULL OR expiration_date >= CURRENT_DATE)
                    ORDER BY expiration_date ASC NULLS LAST, id ASC
                    FOR UPDATE
                    """,
                    [account_id, product_id],
                )
                batches = cursor.fetchall()

                # Verificar se há estoque suficiente
                total_free = sum(Decimal(str(b[4])) for b in batches)
                if total_free < needed_qty:
                    raise ValueError(
                        f"Estoque insuficiente para o produto ID {product_id}. "
                        f"Necessário: {needed_qty}, Disponível livre: {total_free}."
                    )

                # Alocar no lote mais próximo de expirar (FEFO)
                selected_batch = batches[0]
                batch_id = selected_batch[0]

                # Reservar quantidade no lote
                cursor.execute(
                    """
                    UPDATE public.product_batches
                    SET reserved_quantity = reserved_quantity + %s,
                        updated_at = now()
                    WHERE id = %s
                    """,
                    [needed_qty, batch_id],
                )

                # Vincular lote ao item da ordem
                cursor.execute(
                    """
                    UPDATE public.b2b_order_items
                    SET batch_id = %s
                    WHERE id = %s
                    """,
                    [batch_id, item_id],
                )

                # Inserir no Ledger (Kardex)
                cursor.execute(
                    """
                    INSERT INTO public.inventory_movements (
                        account_id, product_id, batch_id, type, quantity, reason, user_id
                    )
                    VALUES (%s, %s, %s, 'entrada', %s, 'Reserva FEFO para Ordem B2B #' || %s, %s)
                    """,
                    [account_id, product_id, batch_id, needed_qty, order_id, user_id],
                )

            # 4. Atualizar status da ordem
            cursor.execute(
                """
                UPDATE public.b2b_orders
                SET status = 'APROVADO_RESERVADO', updated_at = now()
                WHERE id = %s
                """,
                [order_id],
            )

    return get_b2b_order(account_id, order_id) or {}


def pay_b2b_order_simulated(
    account_id: int,
    order_id: int,
    client_id: int,
) -> Dict[str, Any]:
    """Confirms a simulated buyer payment and registers the supplier's sale atomically."""
    from nexa_backend.db_clients import add_client_purchase

    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT client_id, status, payment_status, sale_purchase_id, total_cents, notes
                FROM public.b2b_orders
                WHERE id = %s AND account_id = %s
                FOR UPDATE
                """,
                [int(order_id), int(account_id)],
            )
            order = cursor.fetchone()
            if not order or int(order[0]) != int(client_id):
                raise ValueError("Ordem não encontrada.")

            _, status, payment_status, sale_purchase_id, total_cents, notes = order
            if payment_status == "pago":
                if sale_purchase_id is None:
                    raise ValueError("O pagamento consta como realizado, mas a venda não foi vinculada.")
                return get_b2b_order(account_id, order_id) or {}

            if status != "APROVADO_RESERVADO":
                raise ValueError("O pagamento só pode ser realizado após a aprovação da fornecedora.")

            cursor.execute(
                """
                SELECT product_id, quantity
                FROM public.b2b_order_items
                WHERE order_id = %s
                ORDER BY id ASC
                """,
                [int(order_id)],
            )
            sale_items = [
                {"productId": int(product_id), "quantity": float(quantity)}
                for product_id, quantity in cursor.fetchall()
            ]

            purchase = add_client_purchase(
                account_id=int(account_id),
                client_id=int(client_id),
                purchased_at=None,
                amount_cents=int(total_cents),
                status="pago",
                payment_method_id=None,
                installments_count=1,
                items=sale_items,
                notes=f"Venda B2B simulada - Ordem #{order_id}"
                + (f" - {notes}" if notes else ""),
            )
            cursor.execute(
                """
                UPDATE public.b2b_orders
                SET payment_status = 'pago',
                    paid_at = now(),
                    sale_purchase_id = %s,
                    updated_at = now()
                WHERE id = %s AND account_id = %s
                """,
                [purchase["id"], int(order_id), int(account_id)],
            )

    return get_b2b_order(account_id, order_id) or {}


# ==========================================
# EXPEDIÇÃO E DESPACHO LOGÍSTICO
# ==========================================

def dispatch_b2b_order(
    account_id: int,
    order_id: int,
    carrier: str,
    tracking_code: str,
    operator_id: Optional[int] = None,
    notes: str = "",
) -> Dict[str, Any]:
    """
    Efetua a saída física, baixa definitiva do estoque reservado e gera o QR Code / rastreio.
    """
    with transaction.atomic():
        with connection.cursor() as cursor:
            # 1. Bloqueia a ordem
            cursor.execute(
                """
                SELECT status 
                FROM public.b2b_orders 
                WHERE id = %s AND account_id = %s 
                FOR UPDATE
                """,
                [order_id, account_id],
            )
            row = cursor.fetchone()
            if not row:
                raise ValueError("Ordem não encontrada.")
            if row[0] not in ("APROVADO_RESERVADO", "EM_CONFERENCIA"):
                raise ValueError(f"Ordem não pode ser despachada no status atual ({row[0]}).")

            # 2. Carrega itens e lotes
            cursor.execute(
                """
                SELECT product_id, batch_id, quantity 
                FROM public.b2b_order_items 
                WHERE order_id = %s
                """,
                [order_id],
            )
            items = cursor.fetchall()

            for it in items:
                product_id, batch_id, qty = it[0], it[1], Decimal(str(it[2]))

                if batch_id:
                    # Baixa do lote (remove da reserva e da quantidade total física)
                    cursor.execute(
                        """
                        UPDATE public.product_batches
                        SET quantity = quantity - %s,
                            reserved_quantity = reserved_quantity - %s,
                            updated_at = now()
                        WHERE id = %s
                        """,
                        [qty, qty, batch_id],
                    )

                # Baixa no saldo agregado do produto mestre
                cursor.execute(
                    """
                    UPDATE public.products
                    SET stock_quantity = GREATEST(0, stock_quantity - %s),
                        updated_at = now()
                    WHERE id = %s AND account_id = %s
                    """,
                    [qty, product_id, account_id],
                )

                # Inserir saída definitiva no Kardex
                cursor.execute(
                    """
                    INSERT INTO public.inventory_movements (
                        account_id, product_id, batch_id, type, quantity, reason, user_id
                    )
                    VALUES (%s, %s, %s, 'saida_venda', %s, 'Despacho logístico Ordem #' || %s, %s)
                    """,
                    [account_id, product_id, batch_id, qty, order_id, operator_id],
                )

            # 3. Gerar payload estruturado do QR Code
            qr_payload = json.dumps({
                "nexaTrace": "1.0",
                "orderId": order_id,
                "tracking": tracking_code.strip(),
                "carrier": carrier.strip(),
                "accountId": account_id,
            })

            # 4. Criar registro de Despacho
            cursor.execute(
                """
                INSERT INTO public.b2b_dispatches (
                    order_id, carrier, tracking_code, qr_code_data, operator_id, notes
                )
                VALUES (%s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                [
                    order_id,
                    carrier.strip(),
                    tracking_code.strip(),
                    qr_payload,
                    operator_id,
                    notes.strip() or None,
                ],
            )

            # 5. Atualizar ordem para DESPACHADO
            cursor.execute(
                """
                UPDATE public.b2b_orders
                SET status = 'DESPACHADO', updated_at = now()
                WHERE id = %s
                """,
                [order_id],
            )

    return get_b2b_order(account_id, order_id) or {}


# ==========================================
# RASTREABILIDADE REVERSA EM TEMPO REAL
# ==========================================

def reverse_trace_batch(account_id: int, batch_identifier: str) -> Dict[str, Any]:
    """
    Dado o número de lote, descobre instantaneamente toda a cadeia reversa:
    dados de fabricação/validade, clientes destinatários, ordens despachadas e datas de envio.
    """
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT 
                b.id,
                b.batch_number,
                b.product_id,
                p.name as product_name,
                p.sku as product_sku,
                to_char(b.expiration_date, 'YYYY-MM-DD') as expiration_date,
                b.supplier_origin,
                b.quantity as current_stock,
                b.reserved_quantity
            FROM public.product_batches b
            JOIN public.products p ON p.id = b.product_id AND p.account_id = b.account_id
            WHERE b.account_id = %s AND (b.batch_number ILIKE %s OR b.id::text = %s)
            LIMIT 1
            """,
            [account_id, batch_identifier.strip(), batch_identifier.strip()],
        )
        batch_row = cursor.fetchone()
        if not batch_row:
            return {"found": False, "message": "Lote não localizado."}

        batch_id = batch_row[0]

        # Encontrar todas as ordens despachadas contendo este lote
        cursor.execute(
            """
            SELECT 
                o.id as order_id,
                c.id as client_id,
                c.name as client_name,
                c.email as client_email,
                c.phone as client_phone,
                i.quantity as quantity_delivered,
                d.carrier,
                d.tracking_code,
                to_char(d.dispatched_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as dispatched_at
            FROM public.b2b_order_items i
            JOIN public.b2b_orders o ON o.id = i.order_id
            JOIN public.clients c ON c.id = o.client_id
            JOIN public.b2b_dispatches d ON d.order_id = o.id
            WHERE i.batch_id = %s AND o.account_id = %s
            ORDER BY d.dispatched_at DESC
            """,
            [batch_id, account_id],
        )
        deliveries = cursor.fetchall()

        delivery_list = []
        total_delivered = Decimal("0")
        for d in deliveries:
            qty = Decimal(str(d[5]))
            total_delivered += qty
            delivery_list.append({
                "orderId": d[0],
                "clientId": d[1],
                "clientName": d[2],
                "clientEmail": d[3],
                "clientPhone": d[4],
                "quantityDelivered": float(qty),
                "carrier": d[6],
                "trackingCode": d[7],
                "dispatchedAt": d[8],
            })

    return {
        "found": True,
        "batch": {
            "id": batch_row[0],
            "batchNumber": batch_row[1],
            "productId": batch_row[2],
            "productName": batch_row[3],
            "productSku": batch_row[4],
            "expirationDate": batch_row[5],
            "supplierOrigin": batch_row[6],
            "currentStock": float(batch_row[7]),
            "reservedStock": float(batch_row[8]),
            "totalDelivered": float(total_delivered),
        },
        "deliveries": delivery_list,
    }
