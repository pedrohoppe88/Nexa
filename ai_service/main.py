import os
import logging
import re
import requests as http_requests
from datetime import datetime
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_groq import ChatGroq
from langchain_anthropic import ChatAnthropic
from langchain.agents import AgentExecutor, create_tool_calling_agent
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.tools import tool
from langfuse.callback import CallbackHandler
from langchain_community.embeddings import HuggingFaceEmbeddings
import psycopg
import time
from starlette.requests import Request

# Configuração de logs
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("nexa.ai")

app = FastAPI(
    title="Nexa AI Service",
    description="Microsserviço de Inteligência Artificial para o Nexa-Agro",
    version="1.0.0"
)

@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.perf_counter()
    response = await call_next(request)
    process_time = (time.perf_counter() - start_time) * 1000
    
    logger.info(
        "api_access method=%s path=%s status=%s latency=%.2fms",
        request.method,
        request.url.path,
        response.status_code,
        process_time
    )

    if response.status_code in (401, 403):
        logger.warning(
            "security_alert type=unauthorized_access method=%s path=%s status=%s ip=%s agent=%s",
            request.method,
            request.url.path,
            response.status_code,
            request.client.host if request.client else "unknown",
            request.headers.get("user-agent", "unknown")
        )
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
    model: str = "local"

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


_WMO = {
    0: "Céu limpo", 1: "Principalmente limpo", 2: "Parcialmente nublado", 3: "Nublado",
    45: "Neblina", 48: "Neblina com geada",
    51: "Garoa leve", 53: "Garoa moderada", 55: "Garoa intensa",
    61: "Chuva leve", 63: "Chuva moderada", 65: "Chuva forte",
    71: "Neve leve", 73: "Neve moderada", 75: "Neve forte",
    80: "Pancadas leves", 81: "Pancadas moderadas", 82: "Pancadas fortes",
    95: "Tempestade", 96: "Tempestade com granizo", 99: "Tempestade com granizo intenso",
}

@tool
def get_weather_forecast(city: str) -> str:
    """Busca a previsão do tempo dos próximos 7 dias para uma cidade. Retorna temperatura, chuva, vento e evapotranspiração (ETo) para ajudar em decisões de irrigação, plantio e colheita."""
    try:
        # Limpa pontuation e extrai estado (ex: "Santa Maria - RS?" → city="Santa Maria", state="RS")
        city_clean = re.sub(r'[\?\.\!]+$', '', city.strip())
        state_match = re.search(r'\s*[-–]\s*([A-Z]{2})$', city_clean)
        state_code = state_match.group(1) if state_match else None
        city_query = re.sub(r'\s*[-–]\s*[A-Z]{2}$', '', city_clean).strip()

        geo_params = {"name": city_query, "count": 5, "language": "pt", "format": "json"}
        geo = http_requests.get(
            "https://geocoding-api.open-meteo.com/v1/search",
            params=geo_params,
            timeout=8,
        ).json()
        all_results = geo.get("results") or []

        # Prioriza resultado do Brasil (state_code indica origem BR)
        results_br = [r for r in all_results if r.get("country_code") == "BR"]
        results = results_br if state_code or results_br else all_results
        if not results:
            return f"Cidade '{city}' não encontrada. Tente com o nome completo ou cidade mais próxima."

        loc = results[0]
        lat, lon = loc["latitude"], loc["longitude"]
        city_label = loc.get("name", city)
        region = loc.get("admin1", "")

        weather = http_requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weathercode,et0_fao_evapotranspiration",
                "timezone": "America/Sao_Paulo",
                "forecast_days": 7,
            },
            timeout=8,
        ).json()

        d = weather.get("daily", {})
        days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
        lines = [f"📍 {city_label}{', ' + region if region else ''} — previsão 7 dias:\n"]
        for i, date_str in enumerate(d.get("time", [])):
            dt = datetime.strptime(date_str, "%Y-%m-%d")
            desc = _WMO.get(d["weathercode"][i] if d.get("weathercode") else 0, "—")
            tmax = d["temperature_2m_max"][i] if d.get("temperature_2m_max") else None
            tmin = d["temperature_2m_min"][i] if d.get("temperature_2m_min") else None
            rain = d["precipitation_sum"][i] if d.get("precipitation_sum") else 0
            wind = d["wind_speed_10m_max"][i] if d.get("wind_speed_10m_max") else None
            eto  = d["et0_fao_evapotranspiration"][i] if d.get("et0_fao_evapotranspiration") else None
            lines.append(
                f"{days[dt.weekday()]} {dt.strftime('%d/%m')}: {desc} | "
                f"{tmin:.0f}~{tmax:.0f}°C | "
                f"Chuva: {rain:.1f}mm | "
                f"Vento: {wind:.0f}km/h | "
                f"ETo: {eto:.1f}mm"
            )
        lines.append("\n(ETo = água necessária pela lavoura por dia — use para decidir irrigação)")
        return "\n".join(lines)
    except Exception as e:
        logger.error(f"Erro ao buscar previsão: {e}")
        return "Não foi possível obter a previsão do tempo. Tente novamente."


@tool
def get_product_stock(product_name: str) -> str:
    """Consulta a quantidade em estoque e o preco de um produto pelo seu nome."""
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
def get_product_batches(product_name: str) -> str:
    """Consulta os lotes disponíveis de um produto com validade, safra, localização e quantidade. Útil para perguntas sobre validade, prazo de vencimento, lotes disponíveis ou localização no estoque."""
    try:
        from datetime import date
        today = date.today()
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    select p.name, p.sku, b.batch_number, b.harvest_year,
                           b.expiration_date, b.quantity, p.unit, b.location
                    from public.product_batches b
                    join public.products p on p.id = b.product_id
                    where p.name ilike %s
                      and p.status = 'ativo'
                      and b.quantity > 0
                      and (b.expiration_date is null or b.expiration_date >= %s)
                    order by b.expiration_date asc nulls last, b.created_at asc
                    limit 5
                    """,
                    [f"%{product_name}%", today]
                )
                rows = cur.fetchall()
                if not rows:
                    return f"Nenhum lote ativo encontrado para '{product_name}'. O produto pode não ter lotes cadastrados ou todos estão vencidos."

                results = []
                for name, sku, batch_number, harvest_year, expiration_date, qty, unit, location in rows:
                    parts = [f"- {name} (SKU: {sku or 'N/A'}) | Lote: {batch_number}"]
                    parts.append(f"  Quantidade: {qty} {unit}")
                    if expiration_date:
                        parts.append(f"  Validade: {expiration_date.strftime('%d/%m/%Y')}")
                    else:
                        parts.append(f"  Validade: sem vencimento")
                    if harvest_year:
                        parts.append(f"  Safra: {harvest_year}")
                    if location:
                        parts.append(f"  Localização: {location}")
                    results.append("\n".join(parts))
                return "\n\n".join(results)
    except Exception as e:
        logger.error(f"Erro ao consultar lotes: {e}")
        return "Erro interno ao acessar os lotes de produtos."


@tool
def search_semantic_catalog(query: str) -> str:
    """Busca produtos no catalogo usando similaridade semantica. Util para recomendacoes de sementes, utilidade ou defensivos."""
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
    model_choice = req.model.lower().strip() if req.model else "local"
    
    if model_choice == "local":
        logger.info(f"Executando no modelo local (grátis) para: {req.message}")
        try:
            # Tenta buscar no banco usando pesquisa semântica local
            search_res = search_semantic_catalog(req.message)
            if "Nenhuma informação relevante" in search_res:
                reply = f"Olá! Este é o modelo Local (grátis/offline). Recebi sua mensagem: '{req.message}'. Não encontrei nenhum produto correspondente no catálogo."
            else:
                reply = f"Olá! Este é o modelo Local (grátis/offline). Com base no catálogo:\n\n{search_res}"
        except Exception as e:
            logger.error(f"Erro no modelo local: {e}")
            reply = f"Olá! Este é o modelo Local (grátis/offline). Recebi sua mensagem: '{req.message}'."
        return {"reply": reply}

    groq_key = os.environ.get("GROQ_API_KEY")
    anthropic_key = os.environ.get("ANTHROPIC_API_KEY")
    
    try:
        # Inicializa o LLM com suporte a ferramentas (Tools) de acordo com o modelo selecionado
        if model_choice == "groq":
            if not groq_key:
                raise HTTPException(status_code=400, detail="GROQ_API_KEY não configurada no backend.")
            llm = ChatGroq(
                model="llama-3.3-70b-versatile",
                groq_api_key=groq_key,
                temperature=0.2
            )
        elif model_choice == "claude":
            if not anthropic_key:
                raise HTTPException(status_code=400, detail="ANTHROPIC_API_KEY não configurada no backend.")
            llm = ChatAnthropic(
                model="claude-haiku-4-5-20251001",
                anthropic_api_key=anthropic_key,
                temperature=0.2
            )
        else:
            # Fallback para Groq se o modelo não for reconhecido, ou se preferir erro
            if groq_key:
                logger.warning(f"Modelo '{model_choice}' não reconhecido. Usando Groq como fallback.")
                llm = ChatGroq(
                    model="llama-3.3-70b-versatile",
                    groq_api_key=groq_key,
                    temperature=0.2
                )
            else:
                raise HTTPException(status_code=400, detail=f"Modelo '{model_choice}' não reconhecido e GROQ_API_KEY não disponível.")

        tools = [get_weather_forecast, get_product_stock, get_product_batches, search_semantic_catalog]
        # Claude 0.1.4 não implementa bind_tools — usa llm direto; o atalho de clima cobre o caso principal
        if model_choice == "claude":
            llm_with_tools = llm
        else:
            llm_with_tools = llm.bind_tools(tools)

        # Build prompt messages list
        system_msg = (
            "Você é o assistente virtual da Nexa-Agro. Você ajuda produtores agrícolas e compradores rurais. "
            "Seja simpático, objetivo e responda em português do Brasil de forma resumida."
        )
        messages = [
            {"role": "system", "content": system_msg},
            {"role": "user", "content": req.message}
        ]

        # Passa os callbacks do Langfuse se estiverem ativos
        config = {}
        if langfuse_handler:
            config["callbacks"] = [langfuse_handler]

        # Atalho para queries de clima: evita bug de tool_use_failed no Groq/Llama
        # ao executar a ferramenta diretamente e pedir só recomendações ao LLM
        weather_match = re.search(
            r'previs[ãa]o do tempo.*para (.+?)[\?\.\n]?$',
            req.message, re.IGNORECASE
        )
        if weather_match:
            city = weather_match.group(1).strip()
            logger.info(f"Atalho clima detectado para cidade: '{city}'")
            weather_data = get_weather_forecast.invoke({"city": city})
            rec_messages = [
                {"role": "system", "content": system_msg},
                {"role": "user", "content": (
                    f"Com base nesta previsão do tempo:\n\n{weather_data}\n\n"
                    "Forneça recomendações agrícolas práticas e objetivas para um produtor rural "
                    "(irrigação, plantio, colheita, cuidados especiais). Seja conciso."
                )},
            ]
            final_response = llm.invoke(rec_messages, config=config)
            return {"reply": weather_data + "\n\n---\n" + final_response.content}

        # Call the LLM
        logger.info(f"Chamando LLM com modelo {model_choice} e mensagem: '{req.message}'")
        response = llm_with_tools.invoke(messages, config=config)

        # Check if the model wants to call tools
        if response.tool_calls:
            logger.info(f"O modelo solicitou ferramentas: {response.tool_calls}")

            messages.append(response)

            for tool_call in response.tool_calls:
                tool_name = tool_call["name"]
                tool_args = tool_call["args"]

                if tool_name == "get_weather_forecast":
                    output = get_weather_forecast.invoke(tool_args)
                elif tool_name == "get_product_stock":
                    output = get_product_stock.invoke(tool_args)
                elif tool_name == "get_product_batches":
                    output = get_product_batches.invoke(tool_args)
                elif tool_name == "search_semantic_catalog":
                    output = search_semantic_catalog.invoke(tool_args)
                else:
                    output = f"Erro: Ferramenta {tool_name} desconhecida."

                logger.info(f"Retorno da ferramenta {tool_name}: {output}")

                messages.append({
                    "role": "tool",
                    "content": str(output),
                    "tool_call_id": tool_call["id"]
                })

            logger.info("Enviando resultados das ferramentas de volta ao LLM...")
            final_response = llm.invoke(messages, config=config)
            reply = final_response.content
        else:
            reply = response.content
            
        return {"reply": reply}
    except Exception as e:
        logger.exception("Falha na execução do agente de IA")
        raise HTTPException(status_code=500, detail=str(e))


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

