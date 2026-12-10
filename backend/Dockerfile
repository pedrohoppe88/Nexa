FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY . /app

EXPOSE 8000

CMD ["gunicorn", "nexa_backend.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "7", "--threads", "10", "--worker-class", "gthread", "--timeout", "60", "--keep-alive", "5", "--backlog", "2048", "--max-requests", "1000", "--max-requests-jitter", "50"]
