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

WhatsApp:

- `WHATSAPP_SHARED_SECRET`
- `WHATSAPP_BAILEYS_BASE_URL`
- `WHATSAPP_DEFAULT_ACCOUNT_ID`
- `WHATSAPP_USE_AI`

IA:

- `AI_SERVICE_BASE_URL`

> Para nomes exatos e default behavior, consulte `backend/nexa_backend/env.py` e `backend/nexa_backend/settings.py`.


