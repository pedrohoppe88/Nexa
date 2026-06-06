from langchain_community.embeddings import HuggingFaceEmbeddings
import psycopg
import os

db_name = os.environ.get("POSTGRES_DB", "nexa")
db_user = os.environ.get("POSTGRES_USER", "nexa")
db_pass = os.environ.get("POSTGRES_PASSWORD", "nexa")
db_host = os.environ.get("POSTGRES_HOST", "db")
db_port = os.environ.get("POSTGRES_PORT", "5432")

conn = psycopg.connect(
    dbname=db_name,
    user=db_user,
    password=db_pass,
    host=db_host,
    port=db_port
)

embedder = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
query = "semente resistente a pragas"
query_vector = embedder.embed_query(query)

with conn.cursor() as cur:
    cur.execute(
        """
        select p.name, e.content, (e.embedding <=> %s::vector) as distance
        from public.product_embeddings e
        join public.products p on p.id = e.product_id
        order by distance asc;
        """,
        [str(query_vector)]
    )
    rows = cur.fetchall()
    for name, content, distance in rows:
        print(f"Product: {name}")
        print(f"Distance: {distance}")
        print(f"Confidence: {1 - distance:.2%}")
