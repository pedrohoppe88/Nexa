CREATE INDEX IF NOT EXISTS clients_account_name_id_idx
  ON public.clients(account_id, name, id);

CREATE INDEX IF NOT EXISTS clients_account_status_name_id_idx
  ON public.clients(account_id, status, name, id);
