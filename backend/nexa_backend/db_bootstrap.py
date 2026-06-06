from pathlib import Path

from django.db import connection


def ensure_schema() -> bool:
    with connection.cursor() as cursor:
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
        if (
            table_regclass is not None
            and create_fn is not None
            and auth_fn is not None
            and int(required_columns) == 2
        ):
            sql_dir = Path(__file__).resolve().parent.parent / "sql"
            sql_files = [
                sql_dir / "00_extensions.sql",
                sql_dir / "10_accounts.sql",
                sql_dir / "20_accounts_functions.sql",
                sql_dir / "30_clients.sql",
                sql_dir / "40_products.sql",
                sql_dir / "50_embeddings.sql",
            ]
            for sql_path in sql_files:
                cursor.execute(sql_path.read_text(encoding="utf-8"))
            return False

        sql_dir = Path(__file__).resolve().parent.parent / "sql"
        sql_files = [
            sql_dir / "00_extensions.sql",
            sql_dir / "10_accounts.sql",
            sql_dir / "20_accounts_functions.sql",
            sql_dir / "30_clients.sql",
            sql_dir / "40_products.sql",
            sql_dir / "50_embeddings.sql",
        ]
        for sql_path in sql_files:
            cursor.execute(sql_path.read_text(encoding="utf-8"))
        return True
