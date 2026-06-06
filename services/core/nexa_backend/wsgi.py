import os
from pathlib import Path

from django.core.wsgi import get_wsgi_application


from nexa_backend.env import load_dotenv


load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "nexa_backend.settings")

application = get_wsgi_application()
