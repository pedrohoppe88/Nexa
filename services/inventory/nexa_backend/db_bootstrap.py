from pathlib import Path
from django.db import connection

def ensure_schema() -> bool:
    with connection.cursor() as cursor:
        sql_dir = Path(__file__).resolve().parent.parent / "sql"
        sql_files = [
            sql_dir / "00_extensions.sql",
            sql_dir / "10_accounts.sql",
            sql_dir / "20_accounts_functions.sql",
            sql_dir / "30_clients.sql",
            sql_dir / "40_products.sql",
            sql_dir / "50_inventory.sql",
        ]
        for sql_path in sql_files:
            if sql_path.exists():
                cursor.execute(sql_path.read_text(encoding="utf-8"))
    return True
