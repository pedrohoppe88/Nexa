CREATE TABLE IF NOT EXISTS public.finance_categories (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'ambos',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_categories_kind_check CHECK (kind IN ('receita', 'despesa', 'ambos'))
);

CREATE UNIQUE INDEX IF NOT EXISTS finance_categories_account_name_kind_uidx
  ON public.finance_categories(account_id, lower(name), kind);

CREATE INDEX IF NOT EXISTS finance_categories_account_id_idx
  ON public.finance_categories(account_id, id desc);


CREATE TABLE IF NOT EXISTS public.finance_transactions (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  type text NOT NULL,
  category_id bigint REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  source_type text,
  source_id bigint,
  payment_method_id bigint,
  description text,
  amount_cents bigint NOT NULL,
  occurred_on date NOT NULL DEFAULT current_date,
  status text NOT NULL DEFAULT 'pago',
  reconciled boolean NOT NULL DEFAULT false,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_transactions_type_check CHECK (type IN ('receita', 'despesa')),
  CONSTRAINT finance_transactions_status_check CHECK (status IN ('pendente', 'pago', 'cancelado')),
  CONSTRAINT finance_transactions_amount_check CHECK (amount_cents > 0)
);

ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS occurred_on date NOT NULL DEFAULT current_date;
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pago';
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS category_id bigint;
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS source_type text;
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS source_id bigint;
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS payment_method_id bigint;
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS reconciled boolean NOT NULL DEFAULT false;
ALTER TABLE public.finance_transactions ADD COLUMN IF NOT EXISTS meta jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS finance_transactions_account_occurred_idx
  ON public.finance_transactions(account_id, occurred_on desc, id desc);

CREATE INDEX IF NOT EXISTS finance_transactions_account_type_idx
  ON public.finance_transactions(account_id, type, occurred_on desc, id desc);

CREATE INDEX IF NOT EXISTS finance_transactions_account_category_idx
  ON public.finance_transactions(account_id, category_id, occurred_on desc, id desc);

CREATE UNIQUE INDEX IF NOT EXISTS finance_transactions_source_uidx
  ON public.finance_transactions(account_id, source_type, source_id, type)
  WHERE source_type IS NOT NULL AND source_id IS NOT NULL;


CREATE TABLE IF NOT EXISTS public.finance_payment_methods (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'outro',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_payment_methods_kind_check CHECK (kind IN ('pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'boleto', 'transferencia', 'outro'))
);

CREATE UNIQUE INDEX IF NOT EXISTS finance_payment_methods_account_name_uidx
  ON public.finance_payment_methods(account_id, lower(name));

CREATE INDEX IF NOT EXISTS finance_payment_methods_account_id_idx
  ON public.finance_payment_methods(account_id, id desc);


CREATE TABLE IF NOT EXISTS public.finance_receivables (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  source_type text NOT NULL,
  source_id bigint NOT NULL,
  installment_no integer NOT NULL,
  installments_total integer NOT NULL,
  due_on date NOT NULL,
  amount_cents bigint NOT NULL,
  status text NOT NULL DEFAULT 'aberto',
  paid_on date,
  payment_method_id bigint REFERENCES public.finance_payment_methods(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_receivables_status_check CHECK (status IN ('aberto', 'pago', 'cancelado')),
  CONSTRAINT finance_receivables_installment_check CHECK (installment_no >= 1 and installments_total >= 1 and installment_no <= installments_total),
  CONSTRAINT finance_receivables_amount_check CHECK (amount_cents > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS finance_receivables_source_installment_uidx
  ON public.finance_receivables(account_id, source_type, source_id, installment_no);

CREATE INDEX IF NOT EXISTS finance_receivables_account_due_idx
  ON public.finance_receivables(account_id, due_on desc, id desc);

CREATE INDEX IF NOT EXISTS finance_receivables_account_status_due_idx
  ON public.finance_receivables(account_id, status, due_on desc, id desc);


CREATE TABLE IF NOT EXISTS public.finance_payables (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  category_id bigint REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  description text,
  due_on date NOT NULL DEFAULT current_date,
  amount_cents bigint NOT NULL,
  status text NOT NULL DEFAULT 'aberto',
  paid_on date,
  payment_method_id bigint REFERENCES public.finance_payment_methods(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_payables_status_check CHECK (status IN ('aberto', 'pago', 'cancelado')),
  CONSTRAINT finance_payables_amount_check CHECK (amount_cents > 0)
);

CREATE INDEX IF NOT EXISTS finance_payables_account_due_idx
  ON public.finance_payables(account_id, due_on desc, id desc);

CREATE INDEX IF NOT EXISTS finance_payables_account_status_due_idx
  ON public.finance_payables(account_id, status, due_on desc, id desc);
