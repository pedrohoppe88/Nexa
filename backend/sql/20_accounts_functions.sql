CREATE OR REPLACE FUNCTION public.encrypt_text_aes256(p_plain text, p_key text)
RETURNS bytea
LANGUAGE sql
AS $f$
  SELECT pgp_sym_encrypt(p_plain, p_key, 'cipher-algo=aes256,compress-algo=0');
$f$;

CREATE OR REPLACE FUNCTION public.decrypt_text_aes256(p_cipher bytea, p_key text)
RETURNS text
LANGUAGE sql
AS $f$
  SELECT pgp_sym_decrypt(p_cipher, p_key);
$f$;

CREATE OR REPLACE FUNCTION public.create_account(
  p_email text,
  p_password text,
  p_name text,
  p_company text,
  p_role text DEFAULT 'user'
)
RETURNS bigint
LANGUAGE plpgsql
AS $f$
DECLARE
  v_account_id bigint;
BEGIN
  INSERT INTO public.accounts (email, name, company, password_hash, role)
  VALUES (p_email, p_name, p_company, crypt(p_password, gen_salt('bf', 10)), p_role)
  RETURNING id INTO v_account_id;

  RETURN v_account_id;
END;
$f$;

CREATE OR REPLACE FUNCTION public.create_account(
  p_email text,
  p_password text,
  p_name text,
  p_company text,
  p_enc_key text,
  p_role text DEFAULT 'user'
)
RETURNS bigint
LANGUAGE plpgsql
AS $f$
DECLARE
  v_account_id bigint;
BEGIN
  INSERT INTO public.accounts (email, name, company, company_enc, password_hash, role)
  VALUES (
    p_email,
    p_name,
    CASE WHEN p_enc_key IS NULL OR p_enc_key = '' THEN p_company ELSE NULL END,
    CASE
      WHEN p_company IS NULL THEN NULL
      WHEN p_enc_key IS NULL OR p_enc_key = '' THEN NULL
      ELSE public.encrypt_text_aes256(p_company, p_enc_key)
    END,
    crypt(p_password, gen_salt('bf', 10)),
    p_role
  )
  RETURNING id INTO v_account_id;

  RETURN v_account_id;
END;
$f$;

CREATE OR REPLACE FUNCTION public.create_account(p_email text, p_password text)
RETURNS bigint
LANGUAGE plpgsql
AS $f$
BEGIN
  RETURN public.create_account(p_email, p_password, p_email, NULL);
END;
$f$;

DROP FUNCTION IF EXISTS public.authenticate(text, text);
CREATE OR REPLACE FUNCTION public.authenticate(p_email text, p_password text)
RETURNS TABLE(account_id bigint, ok boolean)
LANGUAGE plpgsql
AS $f$
BEGIN
  RETURN QUERY
  SELECT a.id,
         (a.is_active AND a.password_hash = crypt(p_password, a.password_hash)) AS ok
  FROM public.accounts a
  WHERE a.email = p_email;

  UPDATE public.accounts a
  SET last_login_at = now()
  WHERE a.email = p_email
    AND a.is_active
    AND a.password_hash = crypt(p_password, a.password_hash);
END;
$f$;
