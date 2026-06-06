# 09 — Segurança

> Implementação concentrada em `backend/nexa_backend/middleware.py` e `backend/nexa_backend/views.py`.
> Esta página descreve **o que já está no código**.

## Stack de middlewares

A ordem em `settings.MIDDLEWARE` importa:

```python
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "nexa_backend.middleware.SecurityHeadersMiddleware",
    "nexa_backend.middleware.CorsMiddleware",
    "nexa_backend.middleware.ApiExceptionMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "nexa_backend.middleware.AdminAccessLogMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
```

## Headers de segurança (`SecurityHeadersMiddleware`)

Setados em **toda** resposta (com `setdefault`, ou seja, não sobrescreve quando algo upstream já definiu):

| Header                          | Valor |
|---------------------------------|-------|
| `X-Content-Type-Options`        | `nosniff` |
| `X-Frame-Options`               | `DENY` |
| `Referrer-Policy`               | `strict-origin-when-cross-origin` |
| `Cross-Origin-Opener-Policy`    | `same-origin` |
| `Cross-Origin-Resource-Policy`  | `same-site` |
| `Permissions-Policy`            | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `Content-Security-Policy`       | ver abaixo |

### CSP em uso

```
default-src 'self';
base-uri 'self';
frame-ancestors 'none';
object-src 'none';
img-src 'self' data: blob:;
script-src 'self';
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
font-src 'self' https://fonts.gstatic.com data:;
connect-src 'self' <CORS_ALLOWED_ORIGINS expandidos>
```

Pontos importantes:
- `script-src 'self'` — **sem** `unsafe-inline` nem `unsafe-eval`. Qualquer JS inline quebra; é o que se quer.
- `style-src 'unsafe-inline'` — necessário para Tailwind/styled em runtime. Considerar remover se trocar de estratégia.
- `frame-ancestors 'none'` — proibe iframe; redundante com `X-Frame-Options: DENY`, mas modernos navegadores priorizam CSP.
- `connect-src` permite chamadas para `self` + cada origem listada em `CORS_ALLOWED_ORIGINS`.

### CSP especial do Swagger UI

A view `swagger_ui_view` (`GET /api/docs`) **sobrescreve** o header `Content-Security-Policy` para uma versão mais permissiva — necessário para carregar os assets do Swagger UI 5 do CDN `unpkg.com` e executar o script inline de inicialização com nonce.

```
default-src 'self';
base-uri 'self';
frame-ancestors 'none';
object-src 'none';
img-src 'self' data: blob: https://unpkg.com;
script-src 'self' https://unpkg.com 'nonce-<random>';
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com;
font-src 'self' https://fonts.gstatic.com https://unpkg.com data:;
connect-src 'self' https://unpkg.com <CORS_ALLOWED_ORIGINS expandidos>
```

- O **nonce** é gerado por request via `secrets.token_urlsafe(16)` e aplicado tanto no header CSP quanto no `<script nonce="...">` do HTML. Sem o nonce válido, o navegador bloqueia o script.
- `https://unpkg.com` é a origem do CDN que serve `swagger-ui.css` e `swagger-ui-bundle.js`. Caso queira self-host, basta copiar os assets para `staticfiles/` e remover `unpkg.com` da CSP.
- Essa CSP é aplicada **somente** na resposta de `/api/docs`. Todas as outras rotas seguem a CSP estrita do `SecurityHeadersMiddleware`.

> **Importante**: o `SecurityHeadersMiddleware` usa `response.setdefault(...)`, ou seja, **não sobrescreve** o header se a view já definiu. É exatamente isso que permite a view do Swagger UI ter sua própria política sem ser revertida.

## CORS (`CorsMiddleware`)

Implementação própria (não usamos `django-cors-headers`):

- Decide `allowed = Origin in CORS_ALLOWED_ORIGINS`.
- Se for **preflight OPTIONS** e `allowed`, retorna `204` sem chamar a view.
- Em qualquer resposta com `allowed=True`, adiciona:
  - `Access-Control-Allow-Origin: <origin>`
  - `Vary: Origin`
  - `Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS`
  - `Access-Control-Allow-Headers: Content-Type, Authorization`
  - `Access-Control-Allow-Credentials: true`

> Sem wildcard. `Origin` desconhecido **não** recebe headers CORS — o navegador bloqueia a resposta.

## CSRF

- `CsrfViewMiddleware` ativo por padrão.
- Endpoints `/api/auth/*` e `/api/privacy/*` (POST) usam `@csrf_exempt` pois o front envia JSON via fetch sem cookies de sessão; a proteção contra CSRF nessas rotas vem de:
  - **Origin check**: `_allowed_cookie_origin` valida `Origin` contra a allowlist em **todo** `/api/auth/*`.
  - **SameSite=Lax** no cookie `nexa_refresh`.
  - **Bearer token** (não cookie) para chamadas autenticadas — atacantes em outra origem não conseguem ler o token.

> Se um dia mudarmos `/api/auth/login` para usar sessão Django em vez de JWT, retirar o `@csrf_exempt` e enviar `X-CSRFToken`.

## Masking de logs (`SensitiveDataFilter`)

Filtro instalado em todos os handlers de log. Substitui antes do `emit`:

| Padrão regex | Substituição |
|--------------|--------------|
| `"password": "..."` ou `'password': '...'` | `"password": "***"` |
| `password=...` (query string) | `password=***` |
| `"accessToken": "..."` | `"accessToken": "***"` |
| `Authorization: Bearer <token>` | `Authorization: Bearer ***` |
| `nexa_refresh=<token>` | `nexa_refresh=***` |
| `<local>@<domain>` (e-mail) | `<2 primeiros>***@<domain>` |

> Defesa em profundidade: **não basta** confiar nisso. **Não logue** estruturas que contenham senha em primeiro lugar.

## Handler de exceções (`ApiExceptionMiddleware`)

Cobre apenas rotas `/api/*`:

- `Http404` → `404 { "error": "not_found" }`
- `PermissionDenied` → `403 { "error": "forbidden" }`
- `OperationalError` / `InterfaceError` (`django.db.utils`) → `503 { "error": "service_unavailable" }` e `logger.exception("api_unavailable ...")` com stacktrace. **Disparado quando o Postgres está fora ou a conexão quebrou.**
- Qualquer outra `Exception` → `500 { "error": "server_error" }` e `logger.exception("api_error ...")`.

Rotas fora de `/api/` (ex.: `/admin/`) seguem a página de erro padrão do Django.

### Resiliência do cliente

O front (`AuthContext.tsx`) define `ApiRequestError` e uma função `postJson` com **retry exponencial**:

- Retenta em **5xx**, código `server_error`/`service_unavailable`, ou `TypeError` (falha de rede).
- Backoff: `250ms * 2^attempt`.
- Aplicado em `/api/auth/refresh` (2 retries) e `/api/auth/login` (1 retry). Útil ao subir `docker compose up`, quando o backend pode estar a milissegundos de aceitar conexões.

## Admin access log (`AdminAccessLogMiddleware` & `ApiAccessLogMiddleware`)

Toda request em `/admin*` ou `/api/*` gera uma linha de log estruturada.

### Admin Access
```
admin_access method=GET path=/admin/ status=200 user=ana ip=10.0.0.1
```

### API Access
Registrado em `nexa_backend.middleware.ApiAccessLogMiddleware`:
```
api_access method=POST path=/api/auth/register status=200 account=1 user=1 role=super_admin ip=172.19.0.1 latency=1264.84ms agent=python-requests/2.34.2
```

### Alertas de Segurança (`security_alert`)
Eventos críticos como falhas de autenticação, acessos negados (401/403) ou bloqueios de conta geram alertas específicos:
- `type=unauthorized_access`: Acesso negado a rotas protegidas.
- `type=login_failed`: Senha incorreta.
- `type=login_lockout`: Conta bloqueada após 5 tentativas falhas.
- `type=login_rate_limited`: IP/E-mail temporariamente impedido de tentar login.

## Auditoria Persistente (`audit_logs`)

Além dos logs em console/arquivo, eventos críticos são persistidos na tabela `public.audit_logs` para visualização no dashboard administrativo.
- **Campos**: `event_type`, `level`, `message`, `method`, `path`, `status_code`, `ip_address`, `user_agent`, `latency_ms`, `metadata`.

## Papéis e Permissões (RBAC)

O sistema utiliza um modelo simples de dois níveis:

| Papel (`role`) | Descrição |
|----------------|-----------|
| `user` (default) | Acesso às funcionalidades padrão (Clientes, Produtos, Vendas, Financeiro). |
| `super_admin` | Acesso total, incluindo Gerenciamento de Usuários e visualização de Logs de Auditoria. |

A validação é feita através do claim `role` no token JWT e verificada no backend antes de processar rotas administrativas (`/api/admin/*` e `/api/audit-logs`).

## Cookies em uso

| Cookie         | HttpOnly | Secure       | SameSite | Path        | Max-Age |
|----------------|----------|--------------|----------|-------------|---------|
| `nexa_refresh` | ✅       | `not DEBUG`  | `Lax`    | `/api/auth` | 7 d     |
| `sessionid` (Django admin) | ✅ | `not DEBUG` | `Lax` | `/` | `SESSION_COOKIE_AGE` (1h) |
| `csrftoken` (Django admin) | ❌ | `not DEBUG` | `Lax` | `/` | — |

## Validações de input (em `views.py`)

Todos os helpers seguem o mesmo padrão (booleano, falham fechado):

| Helper | Critério |
|--------|----------|
| `_is_valid_email` | regex simples, ≤ 254 chars, sem whitespace, sem control chars, sem `\x00` |
| `_is_valid_name` | obrigatório, ≤ 120 chars, sem control chars |
| `_is_valid_company` | opcional, ≤ 120 chars |
| `_is_valid_password` | obrigatório, ≤ 128 chars, sem control chars |
| `_is_strong_password` | ≥ 12 chars, com minúscula + maiúscula + dígito + símbolo |
| `_is_plausible_refresh_token` | ≤ 2048 chars, sem control chars |
| `_has_control_chars` | qualquer caractere com `ord < 32` |

## Integração WhatsApp (HMAC)

Toda comunicação entre o backend Django e o microserviço Baileys (`whatsapp/`) é autenticada por **HMAC-SHA256** com `WHATSAPP_SHARED_SECRET`.

| Direção                                    | Cálculo                                | Verificação                      |
|--------------------------------------------|----------------------------------------|----------------------------------|
| Baileys → Django (`/api/whatsapp/inbound`) | `hmac_sha256(secret, raw_body)` em hex | `hmac.compare_digest` (timing-safe) em `views.py::_verify_whatsapp_signature` |
| Django → Baileys (`POST /send`)            | Mesmo cálculo, em `views.py::_send_via_baileys` | Comparação `signature !== expected` no Node (`index.js`) |

Header usado em ambas as direções: `X-Nexa-Signature: <hex>`.

> **Pendência conhecida**: a verificação no lado Node usa `!==` puro, não constant-time. Diferente do Python que usa `hmac.compare_digest`. Para um endpoint de baixo volume de requisições inválidas é academicamente significante mas operacionalmente baixo risco. Mitigação: `crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))` quando comprimentos batem.

### Secrets em jogo

| Secret                       | Onde vive                                   | O que protege |
|------------------------------|---------------------------------------------|---------------|
| `WHATSAPP_SHARED_SECRET`     | env do backend **e** do microserviço        | Quem pode chamar `/api/whatsapp/inbound` ou `POST /send` |
| `whatsapp/auth_state/`       | volume `nexa_whatsapp_auth` no container WA | Credenciais da sessão WhatsApp pareada — vazamento permite atacante se passar pela conta WA |

**Não logar** `WHATSAPP_SHARED_SECRET` nem o conteúdo de `auth_state`. O `SensitiveDataFilter` atual não cobre esses padrões — adicionar regra futuramente.

## Pendências / próximos passos

- Separar `JWT_SECRET` da `SECRET_KEY` do Django.
- HMAC do Node em constant-time (`crypto.timingSafeEqual`).
- Adicionar `WHATSAPP_SHARED_SECRET` e padrões de `auth_state` ao `SensitiveDataFilter`.
- Mover `auth_state/` para volume cifrado (LUKS/EBS encryption) — credenciais de sessão WA são tão valiosas quanto a senha do usuário.
- Detecção de reuso de refresh revogado (revogar família inteira).
- Throttle de login por IP (hoje só por e-mail).
- Adicionar `Strict-Transport-Security` explícito em respostas (hoje vem do `SecurityMiddleware` do Django via `SECURE_HSTS_SECONDS`).
- 2FA / TOTP.
- WAF na frente (Cloudflare, AWS WAF) para mitigar volumetria.
