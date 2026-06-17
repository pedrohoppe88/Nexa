# 🤖 Central de Documentação de Inteligência Artificial (Nexa-Agro)

Bem-vindo à central de documentação da Inteligência Artificial do **Nexa-Agro**. Aqui estão detalhadas todas as configurações do microsserviço de IA (`ai_service`) e o suporte à busca vetorial (`pgvector`).

Esta pasta foi estruturada em tópicos focados para facilitar a manutenção e a integração futura com a documentação principal do projeto.

---

## 🗺️ Mapa de Documentação

Explore os tópicos detalhados clicando nos links abaixo:

1. **[Configuração e Execução do Ambiente](file:///c:/Users/Brayan/Desktop/Nexa-Solution/DOCS/ai/setup.md)**: Configuração de variáveis de ambiente (`.env`), inicialização do Docker e monitoramento de logs.
2. **[Arquitetura do Agente de IA](file:///c:/Users/Brayan/Desktop/Nexa-Solution/DOCS/ai/agent-architecture.md)**: Integração com LangChain, lógica de fallback dinâmico entre Groq (Llama 3.3) e OpenAI, monitoramento de traces no Langfuse.
3. **[Ferramentas do Agente (Agent Tools)](file:///c:/Users/Brayan/Desktop/Nexa-Solution/DOCS/ai/agent-tools.md)**: Descrição detalhada de cada ferramenta ativa do agente (`get_product_stock`, `search_semantic_catalog`) e guia de como adicionar novas ferramentas.
4. **[Integração com pgvector](file:///c:/Users/Brayan/Desktop/Nexa-Solution/DOCS/ai/database-pgvector.md)**: Ativação da extensão de busca vetorial no PostgreSQL, sugestão de schema de banco de dados e exemplos de busca de similaridade semântica (RAG).
5. **[Referência dos Endpoints da API](file:///c:/Users/Brayan/Desktop/Nexa-Solution/DOCS/ai/api-endpoints.md)**: Documentação das rotas HTTP do FastAPI, payloads em formato JSON e comandos cURL para testes rápidos no terminal.
6. **[Integração da IA no Front-End](file:///c:/Users/Brayan/Desktop/Nexa-Solution/DOCS/ai/frontend-integration.md)**: Requisitos da interface, regra de negócio do seletor de modelos com Modal de confirmação e componente React de exemplo.
7. **[Guia do Claude Code CLI](file:///c:/Users/Brayan/Desktop/Nexa-Solution/DOCS/ai/claude-code-setup.md)**: Instalação, autenticação utilizando a conta Claude Pro no terminal e lista de comandos.

---

## 🏗️ Fluxo Geral de Mensagens e IA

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
