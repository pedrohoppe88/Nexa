-- Traceability (Módulo Rastreabilidade)
-- Regras: RN-031..RN-035

-- 1) QR público por lote
-- 2) Metadados públicos/privados do lote rastreável
-- 3) Certificações + ficha de qualidade

CREATE TABLE IF NOT EXISTS public.traceability_batches (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,

  -- RN-031: todo rastreável deve estar vinculado a um lote
  product_batch_id bigint NOT NULL REFERENCES public.product_batches(id) ON DELETE CASCADE,

  -- RN-032
  origin_property text NOT NULL, -- propriedade de origem
  harvest_date date NOT NULL,    -- data de colheita

  processing_date date,
  bottling_date date,

  expiration_date date,
  technical_responsible text,

  -- Quantidade inicial para o lote rastreável (RN-032)
  initial_quantity numeric(12,3) NOT NULL DEFAULT 0,

  -- Controle de “vendido/saída finalizada” para RN-034
  -- Usamos quantidade vendida agregada (muda quando há saída_venda no inventário)
  sold_quantity numeric(12,3) NOT NULL DEFAULT 0,

  -- versão do payload público (para invalidar QR se campos mudarem)
  public_qr_version integer NOT NULL DEFAULT 1,

  -- status/flags
  is_active boolean NOT NULL DEFAULT true,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT traceability_batches_initial_qty_check CHECK (initial_quantity >= 0),
  CONSTRAINT traceability_batches_sold_qty_check CHECK (sold_quantity >= 0),
  CONSTRAINT traceability_batches_origin_len_check CHECK (char_length(origin_property) BETWEEN 1 AND 200),
  CONSTRAINT traceability_batches_harvest_date_check CHECK (harvest_date <= CURRENT_DATE)
);

CREATE UNIQUE INDEX IF NOT EXISTS traceability_batches_product_batch_uidx
  ON public.traceability_batches(product_batch_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_traceability_batches_account ON public.traceability_batches(account_id);
CREATE INDEX IF NOT EXISTS idx_traceability_batches_origin ON public.traceability_batches(account_id, lower(origin_property));


CREATE TABLE IF NOT EXISTS public.traceability_qr_codes (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,

  traceability_batch_id bigint NOT NULL REFERENCES public.traceability_batches(id) ON DELETE CASCADE,

  -- Identificador público carregado pelo QR.
  -- A ideia é ser opaco (ex: base64url de um token) e armazenar um hash no banco.
  public_token_hash text NOT NULL,

  -- Versão do payload (ajuda RN-034/invalidar QR se alterar dados públicos relevantes)
  payload_version integer NOT NULL DEFAULT 1,

  -- Quando o token foi criado
  created_at timestamptz NOT NULL DEFAULT now(),

  -- payload público versionado (para evitar rebuild; opcional)
  -- Mantemos apenas campos públicos serializados
  public_payload jsonb NOT NULL DEFAULT '{}'::jsonb,

  CONSTRAINT traceability_qr_public_token_hash_len_check CHECK (char_length(public_token_hash) BETWEEN 1 AND 512)
);

CREATE UNIQUE INDEX IF NOT EXISTS traceability_qr_codes_token_hash_uidx
  ON public.traceability_qr_codes(public_token_hash);

CREATE INDEX IF NOT EXISTS idx_traceability_qr_codes_traceability_batch ON public.traceability_qr_codes(traceability_batch_id);


CREATE TABLE IF NOT EXISTS public.traceability_certifications (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,
  traceability_batch_id bigint NOT NULL REFERENCES public.traceability_batches(id) ON DELETE CASCADE,

  certification_name text NOT NULL,
  certification_issuer text,
  issued_at date,
  expires_at date,

  document_url text,
  is_active boolean NOT NULL DEFAULT true,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT traceability_certifications_name_len_check CHECK (char_length(certification_name) BETWEEN 1 AND 200)
);

CREATE INDEX IF NOT EXISTS idx_traceability_cert_batches ON public.traceability_certifications(traceability_batch_id);


CREATE TABLE IF NOT EXISTS public.traceability_quality_sheets (
  id bigserial PRIMARY KEY,
  account_id bigint NOT NULL,
  traceability_batch_id bigint NOT NULL REFERENCES public.traceability_batches(id) ON DELETE CASCADE,

  -- ficha de qualidade pode ter vários campos; armazenamos como JSON validado na API
  quality_data jsonb NOT NULL DEFAULT '{}'::jsonb,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  is_active boolean NOT NULL DEFAULT true
);

CREATE UNIQUE INDEX IF NOT EXISTS traceability_quality_sheets_one_per_batch_uidx
  ON public.traceability_quality_sheets(traceability_batch_id)
  WHERE is_active = true;


-- RN-034: auditoria ao alterar lote já vendido
-- A auditoria é gravada em public.audit_logs (já existe), então não criamos tabela extra.

-- Nota RN-035:
-- 1) O estoque/saída é controlado por public.inventory_movements.
-- 2) Quando uma saída_venda ocorrer para um product_batch_id rastreável,
--    sold_quantity deve ser atualizado no microserviço para permitir validações.
--    A validação primária "saída <= disponível" deve ser aplicada ao escrever inventory_movements.
--    Caso não exista ainda, o microserviço vai validar antes de aceitar atualização de rastreabilidade.

