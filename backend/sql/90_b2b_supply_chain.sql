-- 90_b2b_supply_chain.sql
-- Evolução B2B: Lotes com Reserva FEFO, Ordens de Saída, Despacho e Rastreabilidade

-- 1) Evolução de Usuários / RBAC
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS client_id bigint;
ALTER TABLE public.accounts DROP CONSTRAINT IF EXISTS accounts_client_id_fkey;
ALTER TABLE public.accounts
  ADD CONSTRAINT accounts_client_id_fkey
  FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE CASCADE;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS access_status text NOT NULL DEFAULT 'ATIVO';
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_client_id
  ON public.accounts(client_id)
  WHERE client_id IS NOT NULL;

-- 2) Evolução de Lotes de Estoque
ALTER TABLE public.product_batches ADD COLUMN IF NOT EXISTS reserved_quantity numeric(12, 3) NOT NULL DEFAULT 0;
ALTER TABLE public.product_batches ADD COLUMN IF NOT EXISTS supplier_origin text;

-- Move existing product-level stock without lot records into a visible legacy lot.
WITH untracked_stock AS (
  SELECT
    p.account_id,
    p.id AS product_id,
    p.stock_quantity - COALESCE(SUM(b.quantity), 0) AS quantity,
    p.expiration_date,
    p.origin
  FROM public.products p
  LEFT JOIN public.product_batches b
    ON b.account_id = p.account_id
   AND b.product_id = p.id
  GROUP BY p.account_id, p.id, p.stock_quantity, p.expiration_date, p.origin
  HAVING p.stock_quantity > COALESCE(SUM(b.quantity), 0)
),
inserted_legacy_batches AS (
  INSERT INTO public.product_batches (
    account_id, product_id, batch_number, expiration_date,
    quantity, reserved_quantity, supplier_origin
  )
  SELECT
    stock.account_id,
    stock.product_id,
    'ESTOQUE-LEGADO-' || stock.product_id,
    stock.expiration_date,
    stock.quantity,
    0,
    stock.origin
  FROM untracked_stock stock
  WHERE stock.quantity > 0
    AND NOT EXISTS (
      SELECT 1
      FROM public.product_batches existing
      WHERE existing.account_id = stock.account_id
        AND existing.product_id = stock.product_id
        AND existing.batch_number = 'ESTOQUE-LEGADO-' || stock.product_id
    )
  RETURNING id, account_id, product_id, quantity
)
INSERT INTO public.inventory_movements (
  account_id, product_id, batch_id, type, quantity, reason
)
SELECT
  account_id,
  product_id,
  id,
  'entrada',
  quantity,
  'Reconciliação do estoque cadastrado antes do controle por lotes'
FROM inserted_legacy_batches;

CREATE INDEX IF NOT EXISTS idx_batches_fefo_alloc 
  ON public.product_batches(product_id, expiration_date, quantity)
  WHERE quantity > 0;

-- 3) Ordens de Saída (Requisições B2B)
CREATE TABLE IF NOT EXISTS public.b2b_orders (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  client_id bigint NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  origin text NOT NULL DEFAULT 'PORTAL', -- 'PORTAL' | 'INTERNO'
  status text NOT NULL DEFAULT 'RASCUNHO', -- 'RASCUNHO', 'AGUARDANDO_APROVACAO', 'APROVADO_RESERVADO', 'EM_CONFERENCIA', 'DESPACHADO', 'ENTREGUE', 'CANCELADO'
  total_cents bigint NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT b2b_orders_status_check CHECK (status IN ('RASCUNHO', 'AGUARDANDO_APROVACAO', 'APROVADO_RESERVADO', 'EM_CONFERENCIA', 'DESPACHADO', 'ENTREGUE', 'CANCELADO')),
  CONSTRAINT b2b_orders_origin_check CHECK (origin IN ('PORTAL', 'INTERNO')),
  CONSTRAINT b2b_orders_total_check CHECK (total_cents >= 0)
);

CREATE INDEX IF NOT EXISTS idx_b2b_orders_account ON public.b2b_orders(account_id);
CREATE INDEX IF NOT EXISTS idx_b2b_orders_client ON public.b2b_orders(account_id, client_id);
CREATE INDEX IF NOT EXISTS idx_b2b_orders_status ON public.b2b_orders(account_id, status);

ALTER TABLE public.b2b_orders
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS sale_purchase_id bigint REFERENCES public.client_purchases(id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'b2b_orders_payment_status_check'
      AND conrelid = 'public.b2b_orders'::regclass
  ) THEN
    ALTER TABLE public.b2b_orders
      ADD CONSTRAINT b2b_orders_payment_status_check
      CHECK (payment_status IN ('pendente', 'pago'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS b2b_orders_sale_purchase_uidx
  ON public.b2b_orders(sale_purchase_id)
  WHERE sale_purchase_id IS NOT NULL;

-- 4) Itens da Ordem de Saída
CREATE TABLE IF NOT EXISTS public.b2b_order_items (
  id bigserial PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES public.b2b_orders(id) ON DELETE CASCADE,
  product_id bigint NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  batch_id bigint REFERENCES public.product_batches(id) ON DELETE SET NULL,
  quantity numeric(12, 3) NOT NULL,
  unit_price_cents bigint NOT NULL DEFAULT 0,
  CONSTRAINT b2b_order_items_qty_check CHECK (quantity > 0),
  CONSTRAINT b2b_order_items_price_check CHECK (unit_price_cents >= 0)
);

CREATE INDEX IF NOT EXISTS idx_b2b_order_items_order ON public.b2b_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_b2b_order_items_batch ON public.b2b_order_items(batch_id);

-- 5) Despachos Logísticos
CREATE TABLE IF NOT EXISTS public.b2b_dispatches (
  id bigserial PRIMARY KEY,
  order_id bigint NOT NULL UNIQUE REFERENCES public.b2b_orders(id) ON DELETE CASCADE,
  carrier text,
  tracking_code text,
  qr_code_data text,
  dispatched_at timestamptz NOT NULL DEFAULT now(),
  operator_id bigint,
  notes text
);

CREATE INDEX IF NOT EXISTS idx_b2b_dispatches_tracking ON public.b2b_dispatches(tracking_code);
