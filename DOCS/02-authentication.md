# 02 — Autenticação

## Visão geral

A autenticação é feita por **JWT HS256** (access token) e **refresh token opaco** em cookie `httpOnly`.

- Access JWT: enviado no header `Authorization: Bearer <token>`
- Refresh: cookie `nexa_refresh`, com `path=/api/auth`

## JWT (access)

A aplicação:

- assina com `settings.SECRET_KEY`
- inclui `type=access`, `account_id`, `role`, `sub`, `iat`, `exp`

Validação:

- decodifica e valida assinatura
- verifica `exp`
- extrai `account_id` para multi-tenancy

## Refresh token (cookie)

Fluxo:

1. `POST /api/auth/login` emite access JWT + refresh cookie
2. `POST /api/auth/refresh` rotaciona o refresh cookie
3. `POST /api/auth/logout` revoga o refresh e limpa o cookie

O cookie é:

- `httpOnly=true`
- `secure` em produção (baseado no `AUTH_COOKIE_SECURE`)
- `samesite=Lax` por padrão
- `maxAge` baseado em `AUTH_REFRESH_TOKEN_TTL_SECONDS`
- no carregamento, a interface aguarda a validação do refresh antes de liberar rotas protegidas
- falhas de rede/servidor mantêm a sessão em estado de recuperação; apenas refresh inválido (`401`) encerra a sessão local

## Throttle / lockout de login

O login possui proteção contra força bruta:

- `AUTH_LOGIN_MAX_ATTEMPTS` (padrão 5)
- `AUTH_LOGIN_LOCK_MINUTES` (padrão 15)
- em lockout retorna `429 too_many_attempts` com `retryAfterSeconds`
- redefinir a senha de acesso ao Portal B2B pela empresa também limpa o lockout anterior daquele e-mail

## Proteções extras

- Validação do header `Origin` para rotas sensíveis (CORS permitido)
- Sanitização defensiva (control chars, tamanhos máximos)

## Endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me`


