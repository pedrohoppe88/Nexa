# 07 — Deploy & Infraestrutura

## Visão geral

A plataforma tem um ambiente de desenvolvimento via `docker-compose.yml` com:

- Postgres
- API Django (via gateway)
- Front-end (Vite)
- Microserviço WhatsApp (Node)
- (Opcional) serviço de IA

O Compose atual usa o servidor de desenvolvimento do Vite e o `runserver` do Django. **Não use essa configuração diretamente como ambiente de produção.**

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
- Publique frontend e API na mesma origem por meio de um proxy reverso (por exemplo, `https://app.seudominio.com` e `https://app.seudominio.com/api/`). No desenvolvimento com Docker, o Vite encaminha `/api` ao serviço `backend`.
- Deixe `VITE_API_BASE_URL` vazio/ausente quando a API estiver atrás da mesma origem; nunca configure o endereço da API como `localhost` para os navegadores dos clientes.
- Configure `CORS_ALLOWED_ORIGINS` com as origens exatas da aplicação. Para acesso pela rede local, inclua a origem usada pelos computadores (por exemplo, `http://192.168.1.10:5173`); em produção, use o domínio HTTPS.
- Configure o cookie de renovação com `AUTH_COOKIE_SECURE=true` e HTTPS. `SameSite=Lax` é adequado quando frontend e API compartilham a mesma origem/site.
- Use segredo Django e credenciais de banco fortes, não exponha Postgres nem a porta da API diretamente à internet e mantenha banco e backend compartilhados por todos os computadores.
- Habilite TLS no proxy e encaminhe corretamente `Host`, `X-Forwarded-Proto` e `X-Forwarded-For`.
- Configure healthcheck para `GET /api/health`
- Nunca exponha a porta interna do microserviço WhatsApp publicamente


