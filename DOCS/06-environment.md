# 06 — Variáveis de ambiente

## Visão geral

As variáveis são usadas para:

- Secret key do Django
- TTLs de access/refresh
- CORS/allowed origins
- Config do WhatsApp (base url e shared secret)
- Config do proxy de IA

## Arquivos

- `.env` (não commitado)
- `.env.example` (template)

## Principais variáveis (alto nível)

- `DJANGO_SECRET_KEY` / `SECRET_KEY`
- `AUTH_ACCESS_TOKEN_TTL_SECONDS`
- `AUTH_REFRESH_TOKEN_TTL_SECONDS`
- `AUTH_LOGIN_MAX_ATTEMPTS`
- `AUTH_LOGIN_LOCK_MINUTES`
- `CORS_ALLOWED_ORIGINS`
- `AUTH_COOKIE_SECURE`
- `AUTH_COOKIE_SAMESITE`
- `POSTGRES_POOL_MIN_SIZE` / `POSTGRES_POOL_MAX_SIZE` / `POSTGRES_POOL_TIMEOUT_SECONDS`
- `GUNICORN_WORKERS` / `GUNICORN_THREADS`

O backend usa Gunicorn com pool de conexões PostgreSQL. Os valores padrão são 1 conexão
mínima, 6 máximas por processo e timeout de 30 segundos. Para carga, ajuste o número
de workers/threads via `GUNICORN_WORKERS` e `GUNICORN_THREADS` sem ultrapassar o limite
`max_connections` do PostgreSQL.

A configuração padrão usa 7 workers e 10 threads por worker. Com 6 conexões máximas
por worker, há no máximo 42 conexões PostgreSQL simultâneas, mantendo margem abaixo
do limite de 100 conexões.

WhatsApp:

- `WHATSAPP_SHARED_SECRET`
- `WHATSAPP_BAILEYS_BASE_URL`
- `WHATSAPP_DEFAULT_ACCOUNT_ID`
- `WHATSAPP_USE_AI`

IA:

- `AI_SERVICE_BASE_URL`

> Para nomes exatos e default behavior, consulte `backend/nexa_backend/env.py` e `backend/nexa_backend/settings.py`.


