# 07 — Deploy & Infraestrutura

## Visão geral

A plataforma é distribuída via `docker-compose.yml` com:

- Postgres
- API Django (via gateway)
- Front-end (Vite)
- Microserviço WhatsApp (Node)
- (Opcional) serviço de IA

## Subir ambiente local

1) Copie `.env.example` para `.env`
2) Garanta que `WHATSAPP_SHARED_SECRET` está configurado
3) Rode:

```bash
docker compose up -d
```

4) Acompanhe logs:

```bash
docker compose logs -f core-service
docker compose logs -f whatsapp
```

## Portas

- API via gateway: `http://localhost:8000`
- Front-end: `http://localhost:5173`
- Postgres: porta mapeada (no compose)
- WhatsApp: porta interna/saída conforme compose

## Observações de produção

- Não use `runserver` em prod (use `gunicorn`)
- Habilite TLS no proxy
- Configure healthcheck para `GET /api/health`
- Nunca exponha a porta interna do microserviço WhatsApp publicamente


