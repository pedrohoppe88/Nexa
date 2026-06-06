# 06 — Variáveis de ambiente

> Carregadas em duas frentes:
> - **`backend/manage.py`** lê `.env` (na raiz do repo) manualmente e popula `os.environ` antes do Django subir.
> - **`backend/nexa_backend/settings.py`** consome `os.environ.get(...)` com defaults.
> - O parser é minimalista (ver `nexa_backend/env.py`): aceita `KEY=value`, ignora `#`/linhas vazias, remove aspas externas. **Sem expansão de variáveis** (`$OTHER` não é interpolado).
> - Em **Docker compose**, o serviço `backend` recebe o arquivo via `env_file: ./.env` e sobrescreve `POSTGRES_HOST=db` / `POSTGRES_PORT=5432` para apontar ao container do Postgres.

`.env` está no `.gitignore` (linha comentada hoje — o repositório atual carrega um `.env` mínimo de dev para conveniência do compose). O template canônico continua sendo o **`.env.example`** na raiz.

> **Status atual do `.env` committed**: contém apenas `WHATSAPP_SHARED_SECRET` (com placeholder `dev_change_me_*`) e `WHATSAPP_BAILEYS_BASE_URL=http://whatsapp:3001`. **Todos os outros valores caem nos defaults de `settings.py`**, o que é suficiente para subir o compose localmente. Antes de prod, gere um `.env` real e mantenha-o fora do repo.

## `.env.example` (referência)

```bash
POSTGRES_DB=nexa
POSTGRES_USER=nexa
POSTGRES_PASSWORD=nexa
POSTGRES_HOST=localhost
POSTGRES_PORT=5432

DJANGO_DEBUG=true
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
DJANGO_SECRET_KEY=dev-insecure-change-me
DJANGO_CSRF_TRUSTED_ORIGINS=

CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

AUTH_ACCESS_TOKEN_TTL_SECONDS=900
AUTH_REFRESH_TOKEN_TTL_SECONDS=604800
AUTH_COOKIE_SECURE=false
AUTH_COOKIE_SAMESITE=Lax

AUTH_LOGIN_MAX_ATTEMPTS=5
AUTH_LOGIN_LOCK_MINUTES=15

DATA_ENCRYPTION_KEY=

TERMS_VERSION=2026-05-25
PRIVACY_POLICY_VERSION=2026-05-25

SESSION_COOKIE_SECURE=false
SESSION_COOKIE_SAMESITE=Lax
SESSION_COOKIE_AGE=3600
SESSION_EXPIRE_AT_BROWSER_CLOSE=false

CSRF_COOKIE_SECURE=false
CSRF_COOKIE_SAMESITE=Lax

DJANGO_SECURE_SSL_REDIRECT=false
DJANGO_SECURE_PROXY_SSL_HEADER=false
DJANGO_SECURE_HSTS_SECONDS=0
DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS=false
DJANGO_SECURE_HSTS_PRELOAD=false

LOG_LEVEL=INFO
```

> Para iniciar: `cp .env.example .env`.
> Em dev local **fora do Docker**, ajustar `POSTGRES_PORT=65091` (porta mapeada do container; ver `docker-compose.yml`).

## Tabela completa

| Variável                              | Obrig. | Default                                   | Onde |
|---------------------------------------|--------|-------------------------------------------|------|
| **Banco**                             |        |                                           |      |
| `POSTGRES_DB`                         | ⚠️     | `nexa`                                    | `DATABASES.default.NAME` |
| `POSTGRES_USER`                       | ⚠️     | `nexa`                                    | `DATABASES.default.USER` |
| `POSTGRES_PASSWORD`                   | ⚠️     | `nexa`                                    | `DATABASES.default.PASSWORD` |
| `POSTGRES_HOST`                       | ⚠️     | `localhost`                               | `db` quando rodando via compose |
| `POSTGRES_PORT`                       | ⚠️     | `5432`                                    | `65091` em host local (mapeamento do compose) |
| **Django core**                       |        |                                           |      |
| `DJANGO_SECRET_KEY`                   | ✅     | `dev-insecure-change-me` (dev only)        | `SECRET_KEY` — também é a chave HMAC do JWT (ver [02](./02-authentication.md)) |
| `DJANGO_DEBUG`                        | ❌     | `true`                                    | `DEBUG`. Em produção, **deve** ser `false` (e `SECRET_KEY` ≠ default, senão `runserver` aborta) |
| `DJANGO_ALLOWED_HOSTS`                | ❌     | `localhost,127.0.0.1`                     | `ALLOWED_HOSTS` (separado por vírgula) |
| `DJANGO_CSRF_TRUSTED_ORIGINS`         | ❌     | vazio                                     | `CSRF_TRUSTED_ORIGINS` |
| `DJANGO_LANGUAGE_CODE`                | ❌     | `pt-br`                                   | |
| `DJANGO_TIME_ZONE`                    | ❌     | `America/Sao_Paulo`                       | |
| `DJANGO_STATIC_ROOT`                  | ❌     | `<BASE_DIR>/staticfiles`                  | |
| `DJANGO_MEDIA_ROOT`                   | ❌     | `<BASE_DIR>/media`                        | |
| **CORS**                              |        |                                           |      |
| `CORS_ALLOWED_ORIGINS`                | ✅     | `http://localhost:5173,http://127.0.0.1:5173` | Usada por `CorsMiddleware` **e** por `_allowed_cookie_origin` em `/api/auth/*` |
| **Auth / sessão**                     |        |                                           |      |
| `AUTH_ACCESS_TOKEN_TTL_SECONDS`       | ❌     | `900` (15 min)                            | TTL do JWT access token |
| `AUTH_REFRESH_TOKEN_TTL_SECONDS`      | ❌     | `604800` (7 d)                            | TTL do cookie/refresh token |
| `AUTH_COOKIE_SECURE`                  | ❌     | `not DEBUG`                               | flag `Secure` do cookie `nexa_refresh` |
| `AUTH_COOKIE_SAMESITE`                | ❌     | `Lax`                                     | `Lax` / `Strict` / `None` |
| `AUTH_LOGIN_MAX_ATTEMPTS`             | ❌     | `5`                                       | Falhas até lockout |
| `AUTH_LOGIN_LOCK_MINUTES`             | ❌     | `15`                                      | Duração do lockout |
| `DATA_ENCRYPTION_KEY`                 | ❌     | vazio                                     | Quando presente, `company` em `accounts` vai criptografado AES-256 em `company_enc`. **Em produção, sempre setar** |
| **LGPD**                              |        |                                           |      |
| `TERMS_VERSION`                       | ❌     | `2026-05-25`                              | Snapshot gravado em `accounts.terms_version` no aceite |
| `PRIVACY_POLICY_VERSION`              | ❌     | `2026-05-25`                              | Idem para política de privacidade |
| **Sessão Django (cookie de admin)**   |        |                                           |      |
| `SESSION_COOKIE_SECURE`               | ❌     | `not DEBUG`                               | |
| `SESSION_COOKIE_SAMESITE`             | ❌     | `Lax`                                     | |
| `SESSION_COOKIE_AGE`                  | ❌     | `3600`                                    | Em segundos |
| `SESSION_EXPIRE_AT_BROWSER_CLOSE`     | ❌     | `false`                                   | |
| `CSRF_COOKIE_SECURE`                  | ❌     | `not DEBUG`                               | |
| `CSRF_COOKIE_SAMESITE`                | ❌     | `Lax`                                     | |
| **HTTPS / HSTS**                      |        |                                           |      |
| `DJANGO_SECURE_SSL_REDIRECT`          | ❌     | `not DEBUG`                               | Redireciona HTTP→HTTPS |
| `DJANGO_SECURE_PROXY_SSL_HEADER`      | ❌     | `not DEBUG`                               | Quando true, confia em `X-Forwarded-Proto: https` |
| `DJANGO_SECURE_HSTS_SECONDS`          | ❌     | `0` em dev, `31536000` em prod (1 ano)    | |
| `DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS` | ❌   | `not DEBUG`                               | |
| `DJANGO_SECURE_HSTS_PRELOAD`          | ❌     | `not DEBUG`                               | |
| **Logging**                           |        |                                           |      |
| `LOG_LEVEL`                           | ❌     | `INFO`                                    | Aceita `DEBUG/INFO/WARNING/ERROR/CRITICAL` |
| **WhatsApp (compartilhadas backend ↔ microserviço Node)** | | | |
| `WHATSAPP_SHARED_SECRET`              | ⚠️     | vazio                                     | HMAC-SHA256 entre Django e Baileys. Sem ele, **todas** as rotas `/api/whatsapp/*` retornam `503`. Gere com `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `WHATSAPP_BAILEYS_BASE_URL`           | ❌     | `http://localhost:3001`                   | URL que o Django usa para falar com o microserviço (no compose: `http://whatsapp:3001`) |
| `WHATSAPP_DEFAULT_ACCOUNT_ID`         | ❌     | `1`                                       | **`account_id` fixo** usado por `whatsapp_inbound_view`. Hoje a integração WA é mono-tenant; ver [13-whatsapp.md → pendência multi-tenant](./13-whatsapp.md#pendencia-critica-multi-tenant) |
| `WHATSAPP_DJANGO_INBOUND_URL`         | ⚠️     | `http://localhost:8000/api/whatsapp/inbound` | Usada **pelo microserviço Node** para fazer callback ao Django. No compose: `http://backend:8000/api/whatsapp/inbound` |
| `WHATSAPP_PORT`                       | ❌     | `3001`                                    | Porta do microserviço |
| `WHATSAPP_AUTH_STATE_DIR`             | ❌     | `./auth_state`                            | Diretório que o Baileys usa para guardar credenciais. **No compose, mapeado para volume nomeado `nexa_whatsapp_auth`** |
| **IA / Agente (ai_service)** | | | |
| `WHATSAPP_USE_AI`                     | ❌     | `false`                                   | Quando `true`, mensagens WhatsApp inbound são encaminhadas ao agente IA |
| `AI_SERVICE_BASE_URL`                 | ❌     | `http://localhost:8001`                   | URL do microserviço FastAPI de IA |
| `GROQ_API_KEY`                        | ⚠️     | vazio                                     | API key do Groq (LLM principal do agente) |
| `OPENAI_API_KEY`                      | ❌     | vazio                                     | API key OpenAI (fallback / embeddings) |
| `LANGFUSE_PUBLIC_KEY`                 | ❌     | vazio                                     | Tracing de LLM via Langfuse |
| `LANGFUSE_SECRET_KEY`                 | ❌     | vazio                                     | |
| `LANGFUSE_HOST`                       | ❌     | vazio                                     | URL da instância Langfuse |

> **⚠️ "Obrigatória" no sentido prático**: o código tem default funcional, mas você certamente quer trocar em qualquer ambiente que não seja localhost.

## Front-end

`front-end/src/context/AuthContext.tsx` lê `VITE_API_BASE_URL`:

```bash
# front-end/.env (opcional)
VITE_API_BASE_URL=
```

- Vazio (padrão dev) → usa o **proxy do Vite** (`/api` → `http://127.0.0.1:8000`).
- Em **docker-compose**, é setado como `http://localhost:8000` (porta exposta do container backend para o host).
- Em produção/build standalone → setar para o domínio da API (ex.: `https://api.nexa.com`).

## Comportamento por ambiente

| Cenário                      | `POSTGRES_HOST` | `POSTGRES_PORT` | `VITE_API_BASE_URL` | `WHATSAPP_BAILEYS_BASE_URL` | `WHATSAPP_DJANGO_INBOUND_URL` |
|------------------------------|-----------------|-----------------|---------------------|------------------------------|-------------------------------|
| Tudo nativo                  | `localhost`     | `65091`         | vazio (proxy Vite)  | `http://localhost:3001`      | `http://localhost:8000/api/whatsapp/inbound` |
| Tudo via docker compose      | `db` (override) | `5432` (override) | `http://localhost:8000` (override) | `http://whatsapp:3001` (settings dentro do backend container) | `http://backend:8000/api/whatsapp/inbound` (override no compose) |
| Front nativo + backend compose | `db`           | `5432` (no container) | vazio              | depende de quem fala         | depende de quem fala          |

## Boas práticas

- **Não commitar `.env`** (já no `.gitignore`).
- **Em produção**: `DJANGO_DEBUG=false`, `DJANGO_SECRET_KEY` único (≥ 50 chars aleatórios), `DATA_ENCRYPTION_KEY` setado, `CORS_ALLOWED_ORIGINS` restrito ao domínio do front.
- **Rotação de chave**: se `DJANGO_SECRET_KEY` mudar, **todos** os JWTs vigentes se tornam inválidos. Refresh tokens continuam válidos (são opacos), então o front consegue renovar — mas planeje a troca durante janela de baixa.
- **`DATA_ENCRYPTION_KEY`** nunca pode ser perdida: sem ela, `company_enc` é irrecuperável. Guarde em secret manager.

## Validação no boot

Hoje a validação é mínima: `settings.py` só aborta se `DEBUG=False` e `SECRET_KEY == "dev-insecure-change-me"`. Recomendação: adicionar checagens mais estritas em produção (ex.: exigir `DATA_ENCRYPTION_KEY` quando `DEBUG=False`).
