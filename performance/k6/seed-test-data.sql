\set ON_ERROR_STOP on

SELECT id AS test_account_id
FROM public.accounts
WHERE email = :'test_email'
\gset

DELETE FROM public.client_purchases WHERE account_id = :test_account_id;
DELETE FROM public.product_batches WHERE account_id = :test_account_id;
DELETE FROM public.products WHERE account_id = :test_account_id;
DELETE FROM public.clients WHERE account_id = :test_account_id;

INSERT INTO public.clients (
  account_id,
  name,
  email,
  phone,
  client_type,
  city,
  state,
  status,
  total_spend_cents
)
SELECT
  :test_account_id,
  'Cliente K6 ' || generated.id,
  'k6-client-' || generated.id || '@local.test',
  '119' || lpad((10000000 + generated.id)::text, 8, '0'),
  CASE generated.id % 5
    WHEN 0 THEN 'Restaurante'
    WHEN 1 THEN 'Restaurante'
    WHEN 2 THEN 'Mercado'
    WHEN 3 THEN 'Distribuidor'
    ELSE 'Distribuidor'
  END,
  CASE generated.id % 4
    WHEN 0 THEN 'Sao Paulo'
    WHEN 1 THEN 'Campinas'
    WHEN 2 THEN 'Ribeirao Preto'
    ELSE 'Santos'
  END,
  'SP',
  'ativo',
  (generated.id % 500000) + 10000
FROM generate_series(1, 1000) AS generated(id);

INSERT INTO public.products (
  account_id,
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
  status
)
SELECT
  :test_account_id,
  'Produto K6 ' || generated.id,
  'K6-' || lpad(generated.id::text, 4, '0'),
  lpad((9000000000000 + generated.id)::text, 13, '0'),
  'Produto sintético para teste de carga',
  CASE generated.id % 4
    WHEN 0 THEN 'Bebidas'
    WHEN 1 THEN 'Alimentos'
    WHEN 2 THEN 'Limpeza'
    ELSE 'Insumos'
  END,
  'un',
  1000 + (generated.id % 50000),
  500 + (generated.id % 25000),
  100 + (generated.id % 1000),
  20,
  'ativo'
FROM generate_series(1, 1000) AS generated(id);

INSERT INTO public.product_batches (
  account_id,
  product_id,
  batch_number,
  expiration_date,
  location,
  quantity
)
SELECT
  :test_account_id,
  product.id,
  'K6-LOT-' || lpad(product.id::text, 4, '0'),
  current_date + ((30 + (product.id % 365)) || ' days')::interval,
  'Armazem K6',
  product.stock_quantity
FROM public.products AS product
WHERE product.account_id = :test_account_id;

INSERT INTO public.client_purchases (
  account_id,
  client_id,
  purchased_at,
  amount_cents,
  status,
  installments_count,
  items,
  estimated_cost_cents,
  estimated_profit_cents,
  notes
)
SELECT
  :test_account_id,
  client.id,
  now() - ((purchase_number.id % 365) || ' days')::interval,
  5000 + ((client.id + purchase_number.id) % 250000),
  'pago',
  1,
  '[]'::jsonb,
  2500 + ((client.id + purchase_number.id) % 125000),
  2500 + ((client.id + purchase_number.id) % 125000),
  'K6 load fixture'
FROM public.clients AS client
CROSS JOIN generate_series(1, 5) AS purchase_number(id)
WHERE client.account_id = :test_account_id;
