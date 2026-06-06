import requests

def trigger_security_logs():
    url = "http://localhost:8000/api/auth/login"
    payload = {
        "email": "security_test@example.com",
        "password": "WrongPassword123!"
    }
    print(f"--- Triggering login_failed ---")
    for i in range(6):
        response = requests.post(url, json=payload)
        print(f"Attempt {i+1}: Status {response.status_code} - {response.text}")

if __name__ == "__main__":
    trigger_security_logs()
