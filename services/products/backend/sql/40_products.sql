CREATE TABLE IF NOT EXISTS public.products (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  sku text,
  barcode text,
  description text,
  category text,
  unit text NOT NULL DEFAULT 'un',
  price_cents bigint NOT NULL DEFAULT 0,
  cost_cents bigint NOT NULL DEFAULT 0,
  stock_quantity numeric(12, 3) NOT NULL DEFAULT 0,
  stock_min numeric(12, 3) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'ativo',
  promotional_price_cents bigint NOT NULL DEFAULT 0,
  weight_grams bigint NOT NULL DEFAULT 0,
  variations jsonb NOT NULL DEFAULT '{}',
  lot_number text,
  expiration_date date,
  origin text,
  technical_spec text,
  images text[] NOT NULL DEFAULT '{}',
  is_kit boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT products_status_check CHECK (status IN ('ativo', 'inativo')),
  CONSTRAINT products_price_check CHECK (price_cents >= 0),
  CONSTRAINT products_cost_check CHECK (cost_cents >= 0),
  CONSTRAINT products_promo_price_check CHECK (promotional_price_cents >= 0),
  CONSTRAINT products_stock_check CHECK (stock_quantity >= 0),
  CONSTRAINT products_stock_min_check CHECK (stock_min >= 0),
  CONSTRAINT products_name_len_check CHECK (char_length(name) BETWEEN 1 AND 160),
  CONSTRAINT products_sku_len_check CHECK (sku IS NULL OR char_length(sku) BETWEEN 1 AND 60),
  CONSTRAINT products_barcode_len_check CHECK (barcode IS NULL OR char_length(barcode) BETWEEN 6 AND 32),
  CONSTRAINT products_unit_len_check CHECK (char_length(unit) BETWEEN 1 AND 16)
);

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS promotional_price_cents bigint NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS weight_grams bigint NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS variations jsonb NOT NULL DEFAULT '{}';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS lot_number text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS expiration_date date;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS origin text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS technical_spec text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS images text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_kit boolean NOT NULL DEFAULT false;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sku text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS barcode text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS unit text NOT NULL DEFAULT 'un';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS price_cents bigint NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cost_cents bigint NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock_quantity numeric(12, 3) NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock_min numeric(12, 3) NOT NULL DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ativo';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS products_account_sku_uidx
  ON public.products(account_id, lower(sku))
  WHERE sku IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS products_account_barcode_uidx
  ON public.products(account_id, barcode)
  WHERE barcode IS NOT NULL;

CREATE INDEX IF NOT EXISTS products_account_id_idx ON public.products(account_id);
CREATE INDEX IF NOT EXISTS products_account_name_idx ON public.products(account_id, lower(name));
CREATE INDEX IF NOT EXISTS products_account_category_idx ON public.products(account_id, lower(category));
