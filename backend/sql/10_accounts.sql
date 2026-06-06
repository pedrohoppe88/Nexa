CREATE TABLE IF NOT EXISTS public.accounts (
  id bigserial PRIMARY KEY,
  email citext NOT NULL UNIQUE,
  name text NOT NULL,
  company text,
  password_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS company text;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS company_enc bytea;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS terms_version text;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS privacy_version text;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS privacy_accepted_at timestamptz;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS marketing_opt_in boolean NOT NULL DEFAULT false;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS marketing_opt_in_at timestamptz;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user'; -- 'user', 'super_admin'

CREATE TABLE IF NOT EXISTS public.refresh_tokens (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  replaced_by_hash text
);

CREATE INDEX IF NOT EXISTS refresh_tokens_account_id_idx ON public.refresh_tokens(account_id);

CREATE TABLE IF NOT EXISTS public.login_throttles (
  identifier citext PRIMARY KEY,
  failed_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  first_failed_at timestamptz,
  last_failed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS login_throttles_locked_until_idx ON public.login_throttles(locked_until);
