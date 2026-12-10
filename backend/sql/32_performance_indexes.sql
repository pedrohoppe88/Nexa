CREATE INDEX IF NOT EXISTS products_account_name_id_idx
  ON public.products(account_id, lower(name), id);

CREATE INDEX IF NOT EXISTS products_account_status_name_id_idx
  ON public.products(account_id, status, lower(name), id);

CREATE INDEX IF NOT EXISTS products_account_category_name_id_idx
  ON public.products(account_id, lower(category), lower(name), id);

CREATE INDEX IF NOT EXISTS product_batches_account_product_quantity_idx
  ON public.product_batches(account_id, product_id)
  INCLUDE (quantity)
  WHERE quantity > 0;

CREATE INDEX IF NOT EXISTS client_purchases_account_purchased_status_amount_idx
  ON public.client_purchases(account_id, purchased_at, status, amount_cents);
