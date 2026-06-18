# 09 — Segurança

## Princípios

- validação defensiva em todas as entradas
- sanitização de control chars e tamanhos
- multi-tenancy garantida por `account_id`
- headers rígidos (CSP, CORS)
- refresh token em cookie `httpOnly`

## CSP e headers

O servidor injeta `Content-Security-Policy` na página Swagger e aplica restrições em endpoints web.

## Anti-force brute e lockout

Login possui throttle e lockout baseado em identificador (email).

## Criptografia e hash

O hash de senha é aplicado no banco via `pgcrypto`.

## Observabilidade segura

Logs mascaram PII/tokens quando possível.


