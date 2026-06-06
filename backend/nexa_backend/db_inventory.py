import json
from decimal import Decimal
from django.db import connection, transaction, IntegrityError
from datetime import date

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
            RETURNING stock_quantity, stock_min
        """, [quantity, product_id, account_id])
        
        row = cursor.fetchone()
        if row:
            new_qty, stock_min = row
            # RN-020: Alerta de estoque mínimo
            if new_qty <= stock_min:
                cursor.execute("""
                    INSERT INTO public.inventory_alerts (account_id, product_id, type, message)
                    VALUES (%s, %s, 'estoque_minimo', %s)
                """, [account_id, product_id, f"Estoque atingiu o mínimo ({stock_min}). Atual: {new_qty}"])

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

def get_stock_summary(account_id, include_inactive=True):
    """
    Retorna o estoque atual consolidado por produto.
    """
    with connection.cursor() as cursor:
        query = """
            SELECT 
                p.id as product_id,
                p.name,
                p.sku,
                p.status,
                p.stock_quantity,
                p.stock_min,
                p.unit,
                (SELECT count(*) FROM public.product_batches b WHERE b.product_id = p.id AND b.quantity > 0) as active_batches
            FROM public.products p
            WHERE p.account_id = %s
        """
        params = [account_id]
        
        if not include_inactive:
            query += " AND p.status = 'ativo'"
            
        cursor.execute(query, params)
        columns = [col[0] for col in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]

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
