# 05 — Códigos de erro

## Formato

Erros retornam sempre:

```json
{ "error": "<code>" }
```

O HTTP status varia conforme a falha.

## Exemplos comuns

- `invalid_payload` (400)
- `unauthorized` (401)
- `forbidden` (403)
- `email_exists` (409)
- `cpf_cnpj_exists` (409)
- `not_found` (404)
- `too_many_attempts` (429)
- `service_unavailable` (503)
- `bad_gateway` (502)

## Observação

Alguns endpoints retornam códigos específicos (ex.: WhatsApp), mantendo sempre o formato `{ error: ... }`.


