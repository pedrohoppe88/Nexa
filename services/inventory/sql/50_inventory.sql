-- Inventory Schema (Lotes, Movimentos, Alertas)
-- Depende de accounts e products (conceitualmente)

CREATE TABLE IF NOT EXISTS public.product_batches (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,
  product_id bigint NOT NULL,
  batch_number text NOT NULL,
  harvest_year integer, -- Safra
  expiration_date date,
  location text, -- Localização no estoque
  quantity numeric(12, 3) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_batches_qty_check CHECK (quantity >= 0)
);

CREATE INDEX IF NOT EXISTS idx_batches_product ON public.product_batches(account_id, product_id);
CREATE INDEX IF NOT EXISTS idx_batches_expiry ON public.product_batches(expiration_date);

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,
  product_id bigint NOT NULL,
  batch_id bigint REFERENCES public.product_batches(id),
  type text NOT NULL, -- 'entrada', 'saida_venda', 'ajuste_manual', 'perda', 'devolucao', 'entry', 'exit'
  quantity numeric(12, 3) NOT NULL,
  reason text,
  user_id bigint, -- Usuário que realizou o ajuste (RN-019)
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inv_movements_type_check CHECK (type IN ('entrada', 'saida_venda', 'ajuste_manual', 'perda', 'devolucao', 'entry', 'exit'))
);

CREATE TABLE IF NOT EXISTS public.inventory_alerts (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,
  product_id bigint NOT NULL,
  type text NOT NULL, -- 'estoque_minimo', 'validade_proxima', 'vencido'
  message text NOT NULL,
  is_resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inventory_loss_reasons (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,
  name text NOT NULL, -- Ex: 'Estragou', 'Oxidou', 'Azedou'
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inv_loss_reasons_name_len CHECK (char_length(name) BETWEEN 1 AND 100)
);

CREATE INDEX IF NOT EXISTS idx_loss_reasons_account ON public.inventory_loss_reasons(account_id);
