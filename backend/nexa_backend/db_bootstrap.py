from pathlib import Path

from django.db import connection


def ensure_schema() -> bool:
    with connection.cursor() as cursor:
        cursor.execute("select exists(select 1 from pg_type where typname = 'vector')")
        has_vector = bool(cursor.fetchone()[0])

        cursor.execute(
            """
            select
              to_regclass('public.accounts') as accounts_table,
              to_regprocedure('public.create_account(text,text,text,text)') as create_account_fn,
              to_regprocedure('public.authenticate(text,text)') as authenticate_fn,
              (
                select count(*)
                from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'accounts'
                  and column_name in ('name', 'company')
              ) as required_columns
            """
        )
        table_regclass, create_fn, auth_fn, required_columns = cursor.fetchone()

        sql_dir = Path(__file__).resolve().parent.parent / "sql"

        # Bootstrap do core (como já existia)
        sql_files_core = [
            sql_dir / "00_extensions.sql",
            sql_dir / "10_accounts.sql",
            sql_dir / "20_accounts_functions.sql",
            sql_dir / "30_clients.sql",
            sql_dir / "40_products.sql",
            sql_dir / "50_embeddings.sql",
            sql_dir / "50_inventory.sql",
            sql_dir / "60_finance.sql",
            sql_dir / "70_audit_logs.sql",
        ]

        # Bootstrap traceability SEMPRE (para garantir que as tabelas existam)
        sql_traceability = sql_dir / "80_traceability.sql"
        sql_clients_indexes = sql_dir / "31_clients_pagination_indexes.sql"
        sql_performance_indexes = sql_dir / "32_performance_indexes.sql"

        schema_ok = (
            table_regclass is not None
            and create_fn is not None
            and auth_fn is not None
            and int(required_columns) == 2
        )

        if not schema_ok:
            for sql_path in sql_files_core:
                if sql_path.name == "50_embeddings.sql" and not has_vector:
                    continue
                cursor.execute(sql_path.read_text(encoding="utf-8"))

        # Sempre aplicar o módulo de rastreabilidade e B2B Supply Chain
        # (idempotente via IF NOT EXISTS, então não há risco de duplicar)
        if sql_traceability.exists():
            cursor.execute(sql_traceability.read_text(encoding="utf-8"))

        if sql_clients_indexes.exists():
            cursor.execute(sql_clients_indexes.read_text(encoding="utf-8"))

        if sql_performance_indexes.exists():
            cursor.execute(sql_performance_indexes.read_text(encoding="utf-8"))

        sql_b2b = sql_dir / "90_b2b_supply_chain.sql"
        if sql_b2b.exists():
            cursor.execute(sql_b2b.read_text(encoding="utf-8"))

        # Retorna True apenas para indicar que tentou garantir schema
        return True
