import os
import logging
import re
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_groq import ChatGroq
from langchain.agents import AgentExecutor, create_tool_calling_agent
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.tools import tool
from langfuse.callback import CallbackHandler
from langchain_community.embeddings import HuggingFaceEmbeddings
import psycopg

# Configuração de logs
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nexa.ai")

app = FastAPI(
    title="Nexa AI Service",
    description="Microsserviço de Inteligência Artificial para o Nexa-Agro",
    version="1.0.0"
)

# Configurações do Langfuse
langfuse_public = os.environ.get("LANGFUSE_PUBLIC_KEY")
langfuse_secret = os.environ.get("LANGFUSE_SECRET_KEY")
langfuse_host = os.environ.get("LANGFUSE_HOST", "https://cloud.langfuse.com")

langfuse_handler = None
if langfuse_public and langfuse_secret:
    logger.info("Langfuse Callback Handler inicializado com sucesso!")
    langfuse_handler = CallbackHandler(
        public_key=langfuse_public,
        secret_key=langfuse_secret,
        host=langfuse_host
    )

class ChatRequest(BaseModel):
    message: str
    phone: str

class IndexProductRequest(BaseModel):
    product_id: int
    content: str

def get_db_connection():
    """Retorna uma conexão direta com o banco de dados PostgreSQL."""
    db_name = os.environ.get("POSTGRES_DB", "nexa")
    db_user = os.environ.get("POSTGRES_USER", "nexa")
    db_pass = os.environ.get("POSTGRES_PASSWORD", "nexa")
    db_host = os.environ.get("POSTGRES_HOST", "db")
    db_port = os.environ.get("POSTGRES_PORT", "5432")
    
    return psycopg.connect(
        dbname=db_name,
        user=db_user,
        password=db_pass,
        host=db_host,
        port=db_port
    )

def get_embeddings_model():
    """Retorna o modelo de embeddings (HuggingFace local gratuito ou OpenAI)."""
    openai_key = os.environ.get("OPENAI_API_KEY")
    
    if openai_key:
        logger.info("Inicializando OpenAIEmbeddings (text-embedding-3-small com 384 dim)")
        return OpenAIEmbeddings(
            model="text-embedding-3-small",
            openai_api_key=openai_key,
            model_kwargs={"dimensions": 384}
        )
    else:
        logger.info("Inicializando HuggingFaceEmbeddings local (all-MiniLM-L6-v2 com 384 dim)")
        return HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")


@tool
def get_product_stock(product_name: str) -> str:
    """Consulta a quantidade em estoque e detalhes de um produto rural no catálogo pelo seu nome."""
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                # Busca por nome (case-insensitive)
                cur.execute(
                    """
                    select name, stock_quantity, unit, price_cents, stock_min, sku
                    from public.products
                    where name ilike %s and status = 'ativo'
                    limit 3
                    """,
                    [f"%{product_name}%"]
                )
                rows = cur.fetchall()
                if not rows:
                    return f"Nenhum produto ativo encontrado com o nome '{product_name}'."
                
                results = []
                for name, qty, unit, price, stock_min, sku in rows:
                    price_rs = float(price or 0) / 100
                    results.append(
                        f"- {name} (SKU: {sku or 'N/A'}): {qty} {unit} em estoque (Mínimo: {stock_min} {unit}). Preço: R$ {price_rs:.2f}"
                    )
                return "\n".join(results)
    except Exception as e:
        logger.error(f"Erro ao consultar o estoque: {e}")
        return "Erro interno ao acessar o banco de dados de produtos."


@tool
def search_semantic_catalog(query: str) -> str:
    """Busca informações e detalhes sobre produtos e recomendações agrícolas no catálogo usando busca semântica (vetores).
    Útil para tirar dúvidas técnicas sobre os produtos ou encontrar itens por descrição ou utilidade."""
    embedder = get_embeddings_model()
    if not embedder:
        return "Erro: Modelo de busca semântica não está configurado."
    
    try:
        # Gera o embedding da consulta
        query_vector = embedder.embed_query(query)
        
        # Conecta no banco e realiza a busca de similaridade de cosseno
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    select p.name, e.content, (e.embedding <=> %s::vector) as distance
                    from public.product_embeddings e
                    join public.products p on p.id = e.product_id
                    where p.status = 'ativo' and (e.embedding <=> %s::vector) < 0.45
                    order by distance asc
                    limit 3
                    """,
                    [str(query_vector), str(query_vector)]
                )
                rows = cur.fetchall()
                if not rows:
                    return "Nenhuma informação relevante encontrada no catálogo vetorial para esta dúvida."
                
                results = []
                for name, content, distance in rows:
                    results.append(
                        f"Produto: {name}\nDetalhes: {content}\n(Confiança Semântica: {1 - distance:.2%})"
                    )
                return "\n\n".join(results)
    except Exception as e:
        logger.error(f"Erro na busca semântica: {e}")
        return "Erro interno ao realizar a busca semântica no banco de dados."


@app.get("/health")
def health():
    return {"ok": True, "langfuse_connected": langfuse_handler is not None}

@app.post("/api/ai/chat")
async def chat(req: ChatRequest):
    openai_key = os.environ.get("OPENAI_API_KEY")
    groq_key = os.environ.get("GROQ_API_KEY")
    
    if not openai_key and not groq_key:
        logger.warning("OPENAI_API_KEY e GROQ_API_KEY não configuradas no .env. Executando fallback em mock.")
        return {
            "reply": (
                f"Olá! (IA de Testes) Recebi sua mensagem: '{req.message}'.\n"
                "Para ativar as respostas reais com LangChain, configure sua 'GROQ_API_KEY' ou 'OPENAI_API_KEY' no arquivo .env e reinicie os containers!"
            )
        }
    
    try:
        # Inicializa o LLM com suporte a ferramentas (Tools)
        if groq_key:
            logger.info("Inicializando ChatGroq (llama-3.3-70b-versatile)")
            llm = ChatGroq(model="llama-3.3-70b-versatile", temperature=0.3, groq_api_key=groq_key)
        else:
            logger.info("Inicializando ChatOpenAI (gpt-4o-mini)")
            llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.3, openai_api_key=openai_key)
        tools = [get_product_stock, search_semantic_catalog]
        
        # Define o prompt do agente
        prompt = ChatPromptTemplate.from_messages([
            (
                "system",
                "Você é o assistente virtual da Nexa-Agro. Você ajuda produtores agrícolas e compradores rurais. "
                "Você tem acesso a ferramentas para verificar o estoque do catálogo do produtor rural em tempo real "
                "e também realizar buscas semânticas detalhadas no catálogo (útil para responder dúvidas sobre utilidade, recomendações e detalhes técnicos de produtos). "
                "Seja simpático, objetivo e responda em português do Brasil de forma resumida."
            ),
            ("human", "{input}"),
            MessagesPlaceholder(variable_name="agent_scratchpad"),
        ])
        
        # Criação do agente LangChain
        agent = create_tool_calling_agent(llm, tools, prompt)
        agent_executor = AgentExecutor(agent=agent, tools=tools, verbose=True)
        
        # Passa os callbacks do Langfuse se estiverem ativos
        config = {}
        if langfuse_handler:
            config["callbacks"] = [langfuse_handler]
            
        result = agent_executor.invoke({"input": req.message}, config=config)
        return {"reply": result.get("output", "Não consegui processar a resposta do agente.")}
    except Exception as e:
        logger.exception("Falha na execução do agente de IA")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/ai/index-product")
async def index_product(req: IndexProductRequest):
    embedder = get_embeddings_model()
    if not embedder:
        logger.warning("Nenhum modelo de embeddings configurado. Pulando indexação.")
        return {"ok": False, "detail": "Modelo de embeddings não configurado."}
    
    try:
        # Gera o embedding
        embedding = embedder.embed_query(req.content)
        
        # Conecta no banco e insere/atualiza
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    insert into public.product_embeddings (product_id, content, embedding)
                    values (%s, %s, %s)
                    on conflict (product_id)
                    do update set content = excluded.content, embedding = excluded.embedding
                    """,
                    [req.product_id, req.content, embedding]
                )
                conn.commit()
        
        logger.info(f"Produto {req.product_id} indexado com sucesso!")
        return {"ok": True, "detail": f"Produto {req.product_id} indexado com sucesso."}
    except Exception as e:
        logger.exception("Falha na indexação do produto")
        raise HTTPException(status_code=500, detail=str(e))

