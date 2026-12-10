import json
from decimal import Decimal
from django.db import connection, transaction, IntegrityError
from datetime import date
from nexa_backend.dashboard_cache import invalidate_dashboard_summary

def _to_decimal(val):
    if val is None: return Decimal("0")
    return Decimal(str(val))

@transaction.atomic
def register_movement(account_id, product_id, type, quantity, batch_id=None, reason=None, user_id=None):
    """
    Registra um movimento de estoque e atualiza o lote/produto.
    RN-019: Ajustes manuais registram usuário e motivo.
    """
    with connection.cursor() as cursor:
        # 1. Inserir movimento
        cursor.execute("""
            INSERT INTO public.inventory_movements 
            (account_id, product_id, batch_id, type, quantity, reason, user_id, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, now())
        """, [account_id, product_id, batch_id, type, quantity, reason, user_id])

        # 2. Atualizar quantidade no lote se houver
        if batch_id:
            cursor.execute("""
                UPDATE public.product_batches 
                SET quantity = quantity + %s, updated_at = now()
                WHERE id = %s AND account_id = %s
            """, [quantity, batch_id, account_id])
        
        # 3. Atualizar estoque global no produto (denormalizado para performance)
        cursor.execute("""
            UPDATE public.products 
            SET stock_quantity = stock_quantity + %s, updated_at = now()
            WHERE id = %s AND account_id = %s
        """, [quantity, product_id, account_id])
        invalidate_dashboard_summary(int(account_id))

def get_batches_fefo(account_id, product_id):
    """
    RN-017: FEFO (First Expired, First Out)
    RN-018: Produtos vencidos não podem ser vendidos (excluídos da lista FEFO para venda)
    """
    today = date.today()
    with connection.cursor() as cursor:
        cursor.execute("""
            SELECT id, batch_number, expiration_date, quantity, location
            FROM public.product_batches
            WHERE account_id = %s AND product_id = %s AND quantity > 0
              AND (expiration_date IS NULL OR expiration_date >= %s)
            ORDER BY expiration_date ASC NULLS LAST, created_at ASC
        """, [account_id, product_id, today])
        
        columns = [col[0] for col in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]

@transaction.atomic
def process_sale_stock_reduction(account_id, product_id, total_qty_to_reduce):
    """
    RN-016: Baixa automática por venda respeitando FEFO.
    """
    batches = get_batches_fefo(account_id, product_id)
    remaining = _to_decimal(total_qty_to_reduce)
    
    for batch in batches:
        if remaining <= 0: break
        
        batch_qty = _to_decimal(batch['quantity'])
        to_reduce = min(remaining, batch_qty)
        
        register_movement(
            account_id=account_id,
            product_id=product_id,
            type='saida_venda',
            quantity=-to_reduce,
            batch_id=batch['id']
        )
        remaining -= to_reduce
    
    if remaining > 0:
        # Se ainda sobrou, reduz do estoque geral (fallback se não houver lotes suficientes)
        register_movement(
            account_id=account_id,
            product_id=product_id,
            type='saida_venda',
            quantity=-remaining
        )

@transaction.atomic
def get_movements(account_id, movement_type=None, product_id=None):
    """
    Lista movimentações com filtros.
    """
    with connection.cursor() as cursor:
        query = """
            SELECT m.*, p.name as product_name, p.status as product_status
            FROM public.inventory_movements m
            LEFT JOIN public.products p ON m.product_id = p.id
            WHERE m.account_id = %s
        """
        params = [account_id]
        
        if movement_type:
            query += " AND m.type = %s"
            params.append(movement_type)
        if product_id:
            query += " AND m.product_id = %s"
            params.append(product_id)
            
        query += " ORDER BY m.created_at DESC"
        cursor.execute(query, params)
        
        columns = [col[0] for col in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]

def get_stock_summary(
    account_id,
    include_inactive=True,
    page=1,
    page_size=50,
    query=None,
):
    """
    Retorna o estoque atual consolidado por produto.
    """
    filters = ["p.account_id = %s"]
    params = [int(account_id)]
    if not include_inactive:
        filters.append("p.status = 'ativo'")
    if query:
        filters.append("(lower(p.name) like %s or lower(coalesce(p.sku, '')) like %s)")
        search = f"%{query.lower()}%"
        params.extend([search, search])

    filter_sql = " and ".join(filters)
    offset = (page - 1) * page_size

    with connection.cursor() as cursor:
        cursor.execute(
            f"select count(*)::int from public.products p where {filter_sql}",
            params,
        )
        total_items = int(cursor.fetchone()[0])

        cursor.execute(
            f"""
            with paged_products as (
              select p.id
              from public.products p
              where {filter_sql}
              order by lower(p.name) asc, p.id asc
              limit %s offset %s
            ),
            batch_stats as (
              select
                b.product_id,
                count(*)::int as active_batches
              from public.product_batches b
              join paged_products p on p.id = b.product_id
              where b.account_id = %s and b.quantity > 0
              group by b.product_id
            )
            select
              p.id as product_id,
              p.name,
              p.sku,
              p.status,
              p.stock_quantity,
              p.stock_min,
              p.unit,
              coalesce(b.active_batches, 0) as active_batches
            from paged_products page
            join public.products p on p.id = page.id
            left join batch_stats b on b.product_id = p.id
            order by lower(p.name) asc, p.id asc
            """,
            [*params, int(page_size), int(offset), int(account_id)],
        )
        columns = [col[0] for col in cursor.description]
        stock = [dict(zip(columns, row)) for row in cursor.fetchall()]

    return {
        "stock": stock,
        "pagination": {
            "page": page,
            "pageSize": page_size,
            "totalItems": total_items,
            "totalPages": (total_items + page_size - 1) // page_size,
        },
    }


def get_inventory_alerts(account_id, expiration_window_days=30):
    """Calcula alertas ativos a partir do saldo atual e das validades dos lotes."""
    with connection.cursor() as cursor:
        cursor.execute("""
            SELECT p.id AS product_id, p.name AS product_name, p.sku,
                   p.stock_quantity AS quantity, p.stock_min, p.unit
            FROM public.products p
            WHERE p.account_id = %s
              AND p.status = 'ativo'
              AND (
                    p.stock_quantity <= 0
                    OR (p.stock_min > 0 AND p.stock_quantity <= p.stock_min * 2)
              )
            ORDER BY p.stock_quantity ASC, p.name ASC
        """, [account_id])
        columns = [col[0] for col in cursor.description]
        stock_rows = [dict(zip(columns, row)) for row in cursor.fetchall()]

        cursor.execute("""
            SELECT b.id AS batch_id, p.id AS product_id, p.name AS product_name,
                   p.sku, b.batch_number, b.expiration_date, b.quantity, p.unit,
                   b.expiration_date - CURRENT_DATE AS days_until_expiration
            FROM public.product_batches b
            JOIN public.products p
              ON p.id = b.product_id AND p.account_id = b.account_id
            WHERE b.account_id = %s
              AND b.quantity > 0
              AND b.expiration_date IS NOT NULL
              AND b.expiration_date <= CURRENT_DATE + %s
            ORDER BY b.expiration_date ASC, p.name ASC, b.batch_number ASC
        """, [account_id, expiration_window_days])
        columns = [col[0] for col in cursor.description]
        batch_rows = [dict(zip(columns, row)) for row in cursor.fetchall()]

    alerts = []
    for row in stock_rows:
        quantity = _to_decimal(row["quantity"])
        stock_min = _to_decimal(row["stock_min"])
        severity = (
            "critical" if quantity <= 0
            else "low" if quantity <= stock_min
            else "medium"
        )
        suggested_restock = max((stock_min * 2) - quantity, Decimal("0"))
        alerts.append({
            "id": f"stock-{row['product_id']}",
            "type": "stock",
            "severity": severity,
            "productId": row["product_id"],
            "productName": row["product_name"],
            "sku": row["sku"],
            "quantity": float(quantity),
            "stockMin": float(stock_min),
            "unit": row["unit"],
            "suggestedRestockQuantity": float(suggested_restock),
        })

    for row in batch_rows:
        days_until_expiration = int(row["days_until_expiration"])
        expiration_date = row["expiration_date"]
        alerts.append({
            "id": f"batch-{row['batch_id']}",
            "type": "expiration",
            "severity": "expired" if days_until_expiration < 0 else "expiring",
            "productId": row["product_id"],
            "productName": row["product_name"],
            "sku": row["sku"],
            "batchId": row["batch_id"],
            "batchNumber": row["batch_number"],
            "expirationDate": expiration_date.isoformat(),
            "daysUntilExpiration": days_until_expiration,
            "quantity": float(_to_decimal(row["quantity"])),
            "unit": row["unit"],
        })

    return alerts


def create_loss_reason(account_id, name, description=None):
    with connection.cursor() as cursor:
        cursor.execute("""
            INSERT INTO public.inventory_loss_reasons (account_id, name, description)
            VALUES (%s, %s, %s)
            RETURNING id, name, description, is_active
        """, [account_id, name, description])
        row = cursor.fetchone()
        return dict(zip(['id', 'name', 'description', 'is_active'], row))

def list_loss_reasons(account_id, only_active=True):
    with connection.cursor() as cursor:
        query = "SELECT id, name, description, is_active FROM public.inventory_loss_reasons WHERE account_id = %s"
        if only_active:
            query += " AND is_active = true"
        query += " ORDER BY name ASC"
        cursor.execute(query, [account_id])
        columns = [col[0] for col in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]

def delete_loss_reason(account_id, reason_id):
    with connection.cursor() as cursor:
        cursor.execute("DELETE FROM public.inventory_loss_reasons WHERE id = %s AND account_id = %s", [reason_id, account_id])
        return cursor.rowcount > 0
