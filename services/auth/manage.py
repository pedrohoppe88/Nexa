import os
import sys
from pathlib import Path


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    dotenv_path = repo_root / ".env"
    if dotenv_path.exists():
        for line in dotenv_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            os.environ.setdefault(key, value)

    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "nexa_backend.settings")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Are you sure it's installed and available on your PYTHONPATH environment variable? Did you forget to activate a virtual environment?"
        ) from exc

    # Only run bootstrap and migrations if we're starting the server
    if len(sys.argv) > 1 and sys.argv[1] == "runserver":
        import django

        django.setup()
        from django.core.management import call_command
        from nexa_backend.db_bootstrap import ensure_schema

        try:
            ensure_schema()
        except Exception as e:
            print(f"Schema bootstrap failed: {e}")

        # Pre-run migrations if starting server
        call_command("migrate", interactive=False)

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
