-- Tabela para logs de auditoria e segurança
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id bigserial PRIMARY KEY,
    account_id bigint REFERENCES public.accounts(id) ON DELETE CASCADE,
    event_type text NOT NULL, -- 'security_alert', 'api_access', 'auth_event'
    level text NOT NULL, -- 'INFO', 'WARNING', 'ERROR'
    message text NOT NULL,
    method text,
    path text,
    status_code integer,
    ip_address text,
    user_agent text,
    latency_ms numeric(10, 2),
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_account_id ON public.audit_logs(account_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_event_type ON public.audit_logs(event_type);
