# 02 — Autenticação

> Implementação em `backend/nexa_backend/views.py` + `backend/nexa_backend/db_accounts.py`.
> Funções SQL em `backend/sql/20_accounts_functions.sql`.

## Modelo de tokens

| Token         | Tipo           | Vida útil          | Onde guardar (front)            | Onde guardar (back)                   |
|---------------|----------------|--------------------|---------------------------------|---------------------------------------|
| Access token  | JWT HS256      | `AUTH_ACCESS_TOKEN_TTL_SECONDS` (padrão 900s = 15min) | memória (state React) | não persiste |
| Refresh token | Opaco (urlsafe 48 bytes) | `AUTH_REFRESH_TOKEN_TTL_SECONDS` (padrão 604800s = 7d) | cookie `httpOnly` `nexa_refresh`, `path=/api/auth` | hash sha256 em `public.refresh_tokens` |

### Chave de assinatura do JWT

Atualmente usa `settings.SECRET_KEY` como chave HMAC-SHA256.

> **Atenção em produção**: separar a chave do JWT da `SECRET_KEY` do Django (futura `JWT_SECRET`). Trocar a `SECRET_KEY` hoje invalida sessões + tokens existentes.

### Payload do access token

```json
{
  "type": "access",
  "account_id": 42,
  "sub": "42",
  "iat": 1716638400,
  "exp": 1716639300
}
```

> Sem `iss`/`aud`/`roles`/`permissions` no momento. `account_id` é a chave para `get_account_by_id`.

## Hash de senha

- **Algoritmo**: bcrypt cost 12 (`crypt(password, gen_salt('bf', 12))`) — executado **dentro do Postgres** via extensão `pgcrypto`.
- **Verificação**: `password_hash = crypt(senha_apresentada, password_hash)` no SQL `public.authenticate(...)`.
- **A app nunca vê o salt nem manipula o hash.**

## Política de senha (registro)

`_is_strong_password()` em `views.py`:

- **Mínimo 12 caracteres** (acima do default Django de 8).
- Pelo menos **1 minúscula**, **1 maiúscula**, **1 dígito**, **1 não-alfanumérico/whitespace**.
- Validação de payload (`_is_valid_password`) também rejeita `\x00` e control chars (`ord < 32`).
- Tamanho máximo: 128 chars.

## Throttle e lockout

Tabela `public.login_throttles` (identifier = email):

- A cada falha de login, incrementa `failed_count` via upsert atômico.
- Ao atingir `AUTH_LOGIN_MAX_ATTEMPTS` (padrão **5**), define `locked_until = now() + AUTH_LOGIN_LOCK_MINUTES minutos` (padrão **15**).
- Login durante lock retorna `429 too_many_attempts` com `retryAfterSeconds`.
- Login bem-sucedido limpa a linha (`clear_login_failures`).
- Lock expirado é "resetado" pelo próximo registro de falha (volta a `failed_count = 1`).

> Limite é **por e-mail**, não por IP. Avaliar adicionar throttle por IP em uma camada superior (ex.: WAF / nginx `limit_req`).

## Refresh: rotação e revogação

Implementado em `db_accounts.rotate_refresh_token`:

1. Calcula `sha256` do token recebido (cookie `nexa_refresh`).
2. Busca em `refresh_tokens` por hash com `revoked_at IS NULL` e `expires_at > now()`.
3. Se não achar → 401 e cookie é limpo.
4. Se achar: marca o registro como `revoked_at=now()`, `replaced_by_hash=<sha256 do novo>`, e insere novo registro com novo hash + nova expiração.
5. Devolve o novo token em cookie + novo access token.

**Logout** (`/api/auth/logout`): marca `revoked_at=now()` no token corrente (não apaga linha, mantém histórico) e limpa o cookie.

**Deleção de conta** (`/api/privacy/delete`): apaga **todas** as linhas em `refresh_tokens` da conta (CASCADE também via FK) e limpa `login_throttles` do email.

> **Pendência**: hoje não há detecção de **reuso de refresh já revogado**. Se um atacante usar o token roubado **antes** do usuário legítimo, ele rotaciona normalmente; o usuário legítimo cai em 401 no próximo refresh. Recomendado: ao receber um refresh com `revoked_at IS NOT NULL`, invalidar **todos** os refresh tokens da conta. Está no roadmap.

## Endpoints

| Método | Rota                    | Auth                       | Notas |
|--------|-------------------------|----------------------------|-------|
| POST   | `/api/auth/register`    | público                    | exige `termsAccepted`, `privacyAccepted` |
| POST   | `/api/auth/login`       | público                    | throttle por email |
| POST   | `/api/auth/refresh`     | cookie `nexa_refresh`      | rotação obrigatória |
| POST   | `/api/auth/logout`      | cookie (best effort)       | idempotente |
| GET    | `/api/auth/me`          | `Authorization: Bearer`    | retorna `{user}` |

Detalhes completos com payloads em [03-api-reference.md](./03-api-reference.md).

## Verificações de Origin

`_allowed_cookie_origin` em `views.py`: se o request veio com header `Origin`, ele deve estar em `CORS_ALLOWED_ORIGINS` (lido de env). Endpoints `/api/auth/*` retornam `403 forbidden` se não bater. Isso protege contra CSRF cross-origin mesmo sem CSRF token (rotas estão `@csrf_exempt`).

## Cookie de refresh

Definição em `_set_refresh_cookie`:

```python
response.set_cookie(
    "nexa_refresh",
    refresh_token,
    httponly=True,
    secure=AUTH_COOKIE_SECURE,         # True quando DEBUG=False
    samesite=AUTH_COOKIE_SAMESITE,     # padrão "Lax"
    max_age=AUTH_REFRESH_TOKEN_TTL_SECONDS,
    path="/api/auth",
)
```

- **HttpOnly**: impede leitura por JS (mitiga XSS).
- **Secure**: enforced em produção via `AUTH_COOKIE_SECURE=true`.
- **SameSite=Lax**: bloqueia cross-site em métodos não-seguros.
- **Path restrito**: cookie só é enviado para `/api/auth/*` — reduz exposição.

## Recomendações para próximos passos

1. Separar `JWT_SECRET` da `SECRET_KEY`.
2. Adicionar claim `iss`/`aud` ao JWT e validar em `_jwt_decode`.
3. Detecção de reuso de refresh revogado → revogar família inteira.
4. Throttle por IP além de por e-mail.
5. (Opcional) 2FA TOTP — requer nova tabela e fluxo `/auth/2fa/*`.
6. (Opcional) Recuperação de senha por e-mail (requer driver SMTP).
