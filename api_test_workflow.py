import requests
import json
import time
import random
import string

BASE_URL = "http://127.0.0.1:8000/api"

def random_string(length=8):
    return ''.join(random.choices(string.ascii_lowercase + string.digits, k=length))

def test_api():
    email = f"test_{random_string()}@example.com"
    password = "StrongPassword123!"
    company = "Test Company"
    name = "Test User"

    print(f"--- 1. Registering Company: {company} ---")
    reg_data = {
        "email": email,
        "password": password,
        "name": name,
        "company": company,
        "termsAccepted": True,
        "privacyAccepted": True
    }
    
    # Try both 'company' and 'company_name' just in case
    response = requests.post(f"{BASE_URL}/auth/register", json=reg_data)
    if response.status_code != 200 and response.status_code != 201:
        print(f"Registration failed: {response.status_code} {response.text}")
        # Try with company_name if company failed
        reg_data["company_name"] = company
        response = requests.post(f"{BASE_URL}/auth/register", json=reg_data)
        if response.status_code != 200 and response.status_code != 201:
            print(f"Registration failed again: {response.status_code} {response.text}")
            return

    reg_json = response.json()
    access_token = reg_json.get("accessToken")
    print(f"Registration successful! Access Token obtained.")

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json"
    }

    print(f"\n--- 2. Creating a Client ---")
    client_data = {
        "name": "João Silva",
        "email": f"joao_{random_string()}@gmail.com",
        "phone": "11999999999",
        "cpfCnpj": "12345678901",
        "clientType": "Pessoa física",
        "city": "São Paulo",
        "state": "SP",
        "cep": "01001000",
        "addressStreet": "Rua Teste",
        "addressNumber": "123",
        "addressNeighborhood": "Centro",
        "social": "@joaosilva",
        "status": "ativo"
    }
    response = requests.post(f"{BASE_URL}/clients", json=client_data, headers=headers)
    if response.status_code == 201:
        client = response.json().get("client")
        print(f"Client created: {client['name']} (ID: {client['id']})")
    else:
        print(f"Client creation failed: {response.status_code} {response.text}")

    print(f"\n--- 3. Creating a Product ---")
    product_data = {
        "name": "Produto Teste",
        "sku": f"SKU-{random_string().upper()}",
        "barcode": f"789{random_string(10)}",
        "priceCents": 10000, # R$ 100,00
        "costCents": 5000,   # R$ 50,00
        "stockQuantity": 0,
        "stockMin": 5,
        "unit": "un",
        "category": "Eletrônicos"
    }
    response = requests.post(f"{BASE_URL}/products", json=product_data, headers=headers)
    if response.status_code == 201:
        product = response.json().get("product")
        product_id = product['id']
        print(f"Product created: {product['name']} (ID: {product_id})")
    else:
        print(f"Product creation failed: {response.status_code} {response.text}")
        return

    print(f"\n--- 4. Testing Inventory (Entry) ---")
    # Inventory movement: entry
    movement_data = {
        "productId": product_id,
        "type": "entry",
        "quantity": 20,
        "reason": "Initial stock entry"
    }
    response = requests.post(f"{BASE_URL}/inventory/movements", json=movement_data, headers=headers)
    if response.status_code == 201:
        print(f"Inventory entry registered: +20 units")
    else:
        print(f"Inventory entry failed: {response.status_code} {response.text}")

    print(f"\n--- 5. Checking Stock Summary ---")
    response = requests.get(f"{BASE_URL}/inventory/stock", headers=headers)
    if response.status_code == 200:
        stock = response.json().get("stock", [])
        for item in stock:
            if item['productId'] == product_id:
                print(f"Current stock for product {product_id}: {item['quantity']}")
    else:
        print(f"Stock check failed: {response.status_code} {response.text}")

    print(f"\n--- 6. Testing Inventory (Exit/Sale) ---")
    movement_data = {
        "productId": product_id,
        "type": "exit",
        "quantity": 5,
        "reason": "Sample sale"
    }
    response = requests.post(f"{BASE_URL}/inventory/movements", json=movement_data, headers=headers)
    if response.status_code == 201:
        print(f"Inventory exit registered: -5 units")
    else:
        print(f"Inventory exit failed: {response.status_code} {response.text}")

    print(f"\n--- 7. Checking Stock Summary Again ---")
    response = requests.get(f"{BASE_URL}/inventory/stock", headers=headers)
    if response.status_code == 200:
        stock = response.json().get("stock", [])
        for item in stock:
            if item['productId'] == product_id:
                print(f"Current stock for product {product_id}: {item['quantity']}")
    else:
        print(f"Stock check failed: {response.status_code} {response.text}")

if __name__ == "__main__":
    test_api()
