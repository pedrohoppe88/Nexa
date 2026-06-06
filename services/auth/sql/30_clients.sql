CREATE TABLE IF NOT EXISTS public.clients (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  email citext NOT NULL,
  phone text,
  cpf_cnpj text,
  client_type text,
  birth_date date,
  city text,
  state text,
  cep text,
  address_street text,
  address_number text,
  address_complement text,
  address_neighborhood text,
  address text,
  social text,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  company text,
  status text NOT NULL DEFAULT 'ativo',
  last_contact_at timestamptz NOT NULL DEFAULT now(),
  total_spend_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clients_status_check CHECK (status IN ('ativo', 'inativo')),
  CONSTRAINT clients_total_spend_check CHECK (total_spend_cents >= 0),
  CONSTRAINT clients_cpf_cnpj_len_check CHECK (cpf_cnpj is null or char_length(cpf_cnpj) in (11, 14)),
  CONSTRAINT clients_cep_len_check CHECK (cep is null or char_length(cep) = 8),
  CONSTRAINT clients_type_check CHECK (
    client_type is null or client_type in ('Pessoa física', 'Restaurante', 'Mercado', 'Empório', 'Distribuidor')
  )
);

ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS cpf_cnpj text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS client_type text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS birth_date date;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS state text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS cep text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS address_street text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS address_number text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS address_complement text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS address_neighborhood text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS social text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS clients_account_email_uidx ON public.clients(account_id, email);
CREATE UNIQUE INDEX IF NOT EXISTS clients_account_cpf_cnpj_uidx ON public.clients(account_id, cpf_cnpj);
CREATE INDEX IF NOT EXISTS clients_account_id_idx ON public.clients(account_id);
CREATE INDEX IF NOT EXISTS clients_account_name_idx ON public.clients(account_id, name);

CREATE TABLE IF NOT EXISTS public.client_purchases (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  client_id bigint NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  amount_cents bigint NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_purchases_amount_check CHECK (amount_cents >= 0)
);

CREATE INDEX IF NOT EXISTS client_purchases_account_client_idx
  ON public.client_purchases(account_id, client_id, purchased_at desc);

CREATE INDEX IF NOT EXISTS client_purchases_account_purchased_idx
  ON public.client_purchases(account_id, purchased_at desc, id desc);
