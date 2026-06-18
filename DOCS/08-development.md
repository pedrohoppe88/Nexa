# 08 — Setup de desenvolvimento

## Objetivo

Facilitar a execução do projeto localmente para desenvolvimento e testes.

## Opção recomendada: Docker Compose

Use `docker-compose.yml` na raiz:

```bash
cp .env.example .env
docker compose up -d
```

Em seguida:

- verifique `core-service` e `product-service` logs
- se necessário ajuste `WHATSAPP_SHARED_SECRET`

## Opção: executar nativamente

Passos gerais:

- criar venv
- instalar dependências em `backend/`
- configurar variáveis em `.env`
- rodar `python manage.py runserver`

> Para detalhes completos, consulte `DOCS/07-deployment.md` e `backend/requirements.txt`.


