# ⚙️ Configuração e Execução do Ambiente de IA

Este guia orienta sobre como configurar as variáveis de ambiente, inicializar os contêineres Docker e monitorar os logs do microsserviço de IA no **Nexa-Agro**.

---

## 🔑 Variáveis de Ambiente (.env)

O arquivo `.env` localizado na raiz do projeto é compartilhado entre os serviços. Certifique-se de configurar as seguintes variáveis para o módulo de IA:

```bash
# ==========================================
# INTEGRAÇÃO DE INTELIGÊNCIA ARTIFICIAL
# ==========================================

# Ativa ou desativa o repasse de mensagens do WhatsApp para a IA
WHATSAPP_USE_AI=true

# URL interna onde o Django se comunica com o FastAPI de IA
AI_SERVICE_BASE_URL=http://ai-service:8001

# Chave da API do Groq (Recomendado: Gratuito, rápido e ideal para o hackathon)
GROQ_API_KEY=gsk_suachaveaqui...

# Chave da API da OpenAI (Caso opte por usar GPT-4o-mini em vez de Llama)
OPENAI_API_KEY=sk-proj-suachaveaqui...

# ==========================================
# RASTREAMENTO E TRACES (LANGFUSE)
# ==========================================
LANGFUSE_PUBLIC_KEY=pk-lf-suachaveaqui...
LANGFUSE_SECRET_KEY=sk-lf-suachaveaqui...
LANGFUSE_HOST=https://cloud.langfuse.com
```

---

## 🐳 Inicializando Contêineres Docker

Para subir toda a infraestrutura (incluindo o banco com suporte a `pgvector` e o contêiner do `ai-service`), utilize o comando:

```bash
docker compose up -d --build
```

Isso fará o download da imagem do `pgvector`, compilará a imagem do FastAPI a partir do `ai_service/Dockerfile` e inicializará todos os serviços.

---

## 📊 Monitoramento de Logs

Você pode verificar se o servidor Uvicorn inicializou corretamente ou monitorar as requisições de mensagens do WhatsApp em tempo real rodando:

```bash
docker compose logs -f ai-service
```

### Logs normais de inicialização:
```text
INFO:     Will watch for changes in these directories: ['/app']
INFO:     Uvicorn running on http://0.0.0.0:8001 (Press CTRL+C to quit)
INFO:     Started reloader process [1] using StatReload
INFO:     Started server process [8]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```
