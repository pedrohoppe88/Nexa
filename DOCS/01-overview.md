# 01 — Visão geral & Arquitetura

## O que é a Nexa Solution

A **Nexa Solution** é uma plataforma web (front-end em React + back-end em Django) para gerenciar o ciclo comercial de uma empresa:

- **Clientes (CRM)** e **histórico de compras**
- **Produtos**
- **Estoque** (lotes/FEFO, movimentações e perdas)
- **Vendas e Dashboard** (KPIs e listagens)
- **WhatsApp** via microserviço (Baileys)
- Integração opcional com **serviço de IA**

## Stack

| Camada | Tecnologia |
|---|---|
| Linguagem | Python 3.12 |
| Framework | Django 5 (views funcionais, sem DRF) |
| Banco | PostgreSQL 16 |
| Cripto/Hash no banco | `pgcrypto` (bcrypt + AES) |
| Tokens | JWT **HS256** (implementado na aplicação) |
| Auth state | refresh token opaco em cookie `httpOnly` |
| Gateway | Nginx roteando `/api/*` para serviços |
| WhatsApp | Microserviço Node.js 20 com Baileys + Express |
| Integração WA | assinatura HMAC via `X-Nexa-Signature` |

## Estrutura do repositório

- `backend/` — código do Django (API)
- `DOCS/` — documentação técnica
- `front-end/` — SPA React
- `whatsapp/` — microserviço Node do WhatsApp

## Multi-tenancy

O isolamento ocorre por **`account_id`**:

- Toda requisição autenticada determina o `account_id` a partir do **Bearer token**
- Cada camada de dados filtra/impõe `account_id` em todas as queries

## Bootstrap do banco (schema do domínio)

O projeto usa SQL idempotente para construir o schema do domínio na inicialização.

- DDL/Functions ficam em `backend/sql/`
- O schema é aplicado no boot via `db_bootstrap.ensure_schema()`

## Fluxos principais

### Auth
- `register` → cria conta + consents + emite access JWT + refresh cookie
- `login` → valida credenciais + emite novo par
- `refresh` → rotaciona refresh cookie
- `logout` → revoga refresh + limpa cookie
- `me` → retorna usuário via access JWT

### Cliente + compras
- CRUD de clientes
- Registro/remoção de compras por cliente
- Agregações (ticket médio, recorrência, última compra) são calculadas por SQL

### Vendas + Dashboard
- Listagem unificada de vendas (`/api/sales`)
- Resumo de KPIs (`/api/dashboard/summary`)

### WhatsApp
- Inbound webhook assinado via HMAC
- Envio via `/api/whatsapp/send` usando assinatura e consulta de health
- QR e status expostos via endpoints internos

## Observação sobre OpenAPI

O back-end expõe schema OpenAPI 3.0.3 e Swagger UI.

- `GET /api/schema` — JSON da especificação
- `GET /api/docs` — interface Swagger UI


