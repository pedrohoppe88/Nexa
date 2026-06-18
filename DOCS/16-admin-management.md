# 16 — Gerenciamento Administrativo

## Visão geral

Endpoints administrativos ficam restritos ao papel **`super_admin`**.

## Endpoints

- `GET /api/admin/users`
- `POST /api/admin/users`
- `DELETE /api/admin/users/<targetId>`
- `PATCH /api/admin/users/<targetId>`

Regras:

- não é permitido deletar a própria conta do admin
- alteração de role permite `user` e `super_admin`

## Audit logs

- `GET /api/audit-logs?limit=...`

Retorna entradas registradas em log estruturado com masking.


