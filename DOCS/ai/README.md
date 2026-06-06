# 🤖 Documentação da Integração de Inteligência Artificial (Nexa-Agro)

Esta pasta contém toda a documentação, especificações e arquitetura técnica referentes ao microsserviço de Inteligência Artificial e à infraestrutura de busca vetorial (`pgvector`) no projeto **Nexa-Agro**.

---

## 🏗️ Visão Geral da Arquitetura

O ecossistema do **Nexa-Agro** se baseia em uma arquitetura de microsserviços. O fluxo de mensagens do WhatsApp e a interação com a IA funcionam da seguinte forma:

```mermaid
graph TD
    WhatsApp[Cliente / WhatsApp] -->|Envia Mensagem| NodeBot[Serviço WhatsApp / Node.js + Baileys]
    NodeBot -->|Webhook Inbound| Django[Backend / Django]
    Django -->|Se WHATSAPP_USE_AI=true| AIService[Serviço de IA / FastAPI]
    AIService -->|Usa LangChain & LLM| OpenAI["OpenAI API (gpt-4o-mini)"]
    AIService -->|1. Rastreamento e Traces| Langfuse[Langfuse Painel]
    AIService -->|2. Ferramenta de Estoque| Database[("PostgreSQL + pgvector")]
    AIService -->|Retorna Resposta| Django
    Django -->|Resposta formatada| NodeBot
    NodeBot -->|Envia de volta| WhatsApp
```

---

## 🛠️ Tecnologias Utilizadas no Módulo de IA

1. **Python 3.12 & FastAPI**: Framework web para o microsserviço de IA (`ai_service`), expondo endpoints rápidos e leves.
2. **LangChain & LangChain-OpenAI**: Framework para desenvolvimento de aplicações baseadas em modelos de linguagem (LLM). Utilizado para criar o agente inteligente baseado em `gpt-4o-mini`.
3. **psycopg (v3)** & **pgvector**: Driver e biblioteca Python para comunicação direta com a base de dados PostgreSQL e execução de buscas vetoriais.
4. **Langfuse**: Plataforma de observabilidade de código aberto para LLMs, permitindo monitorar o custo, tempo de resposta, latência e comportamento dos prompts em tempo real.
5. **Docker & Docker Compose**: Orquestração simplificada do ambiente.

---

## ⚙️ Variáveis de Ambiente (.env)

Para o correto funcionamento do serviço de IA, as seguintes variáveis devem ser definidas no arquivo `.env` principal na raiz do projeto:

```bash
# Habilita ou desabilita o redirecionamento de mensagens do WhatsApp para a IA
WHATSAPP_USE_AI=true

# URL base onde o Django encontrará o serviço FastAPI de IA
AI_SERVICE_BASE_URL=http://ai-service:8001

# Chave de API da OpenAI (caso opte por OpenAI)
OPENAI_API_KEY=sua-chave-openai-aqui

# Chave de API do Groq (gratuita e recomendada para o hackathon)
GROQ_API_KEY=sua-chave-groq-aqui

# Integração e monitoramento com o Langfuse (Opcional, mas altamente recomendado)
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
```

---

## 🗄️ Busca Vetorial com `pgvector`

O banco de dados do projeto foi migrado de `postgres:16` para a imagem oficial `pgvector/pgvector:pg16` no arquivo `docker-compose.yml`, adicionando suporte nativo a buscas vetoriais e embeddings.

### Como ativar a extensão no banco de dados

Uma vez que o container do banco de dados esteja ativo, é necessário conectar ao Postgres e rodar o comando SQL para habilitar a extensão `vector`:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

### Exemplo de uso para RAG (Retrieval-Augmented Generation)

No desenvolvimento do agente, a busca vetorial será utilizada para armazenar e consultar embeddings de documentos agrícolas, manuais de produtos rurais e histórico de compras.

Estrutura básica sugerida para a tabela de embeddings no PostgreSQL:

```sql
CREATE TABLE product_embeddings (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    content TEXT,
    embedding vector(1536) -- Para embeddings do gpt-4o-mini ou text-embedding-3-small
);
```

---

## 📡 Endpoints da API de IA

O microsserviço de IA escuta na porta **`8001`** e fornece os seguintes endpoints principais:

### 1. Rota de Chat da IA
* **Endpoint**: `POST /api/ai/chat`
* **Corpo da Requisição**:
  ```json
  {
    "message": "Qual é o estoque atual de milho?",
    "phone": "5551999999999"
  }
  ```
* **Retorno esperado**:
  ```json
  {
    "reply": "O estoque atual de Milho Híbrido (SKU: MLH-001) é de 150 sacos de 60kg. O preço atual é de R$ 85,00 por saco."
  }
  ```

### 2. Verificação de Saúde
* **Endpoint**: `GET /health`
* **Retorno esperado**:
  ```json
  {
    "ok": true,
    "langfuse_connected": true
  }
  ```

---

## 🚀 Como Executar Localmente

Para subir todo o ambiente, incluindo a nova estrutura de IA:

1. Configure as chaves no arquivo `.env`.
2. Execute o comando de inicialização com build dos novos contêineres:
   ```bash
   docker compose up -d --build
   ```
3. Acompanhe os logs da IA em tempo real:
   ```bash
   docker compose logs -f ai-service
   ```
