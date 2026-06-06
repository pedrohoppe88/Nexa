import requests
import json

base_url = "http://localhost:8001"

# 1. Test "local" model (should work and use local database search)
print("--- TESTE MODELO LOCAL ---")
payload_local = {
    "message": "milho",
    "phone": "5551999999999",
    "model": "local"
}
try:
    r = requests.post(f"{base_url}/api/ai/chat", json=payload_local)
    print(f"Status: {r.status_code}")
    print("Response:")
    print(r.json())
except Exception as e:
    print(f"Error: {e}")

# 2. Test "groq" model (should work using Groq API key)
print("\n--- TESTE MODELO GROQ ---")
payload_groq = {
    "message": "Qual é a quantidade de milho em estoque?",
    "phone": "5551999999999",
    "model": "groq"
}
try:
    r = requests.post(f"{base_url}/api/ai/chat", json=payload_groq)
    print(f"Status: {r.status_code}")
    print("Response:")
    print(r.json())
except Exception as e:
    print(f"Error: {e}")

# 3. Test "claude" model (should fail because ANTHROPIC_API_KEY is empty)
print("\n--- TESTE MODELO CLAUDE (SEM CHAVE) ---")
payload_claude = {
    "message": "Olá Claude",
    "phone": "5551999999999",
    "model": "claude"
}
try:
    r = requests.post(f"{base_url}/api/ai/chat", json=payload_claude)
    print(f"Status: {r.status_code}")
    print("Response:")
    print(r.json())
except Exception as e:
    print(f"Error: {e}")
