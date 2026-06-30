import pytest
from fastapi.testclient import TestClient
import sys
from pathlib import Path

# Add backend to path
sys.path.append(str(Path(__file__).parent.parent / "backend"))

import server
from server import app

@pytest.fixture
def anyio_backend():
    return 'asyncio'

@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c

@pytest.mark.anyio
async def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

@pytest.mark.anyio
async def test_seed_data(client):
    response = client.post("/api/seed-data")
    assert response.status_code == 200
    assert response.json()["message"] == "seeded"

@pytest.mark.anyio
async def test_auth_register_and_login(client):
    # Register Customer
    customer_data = {
        "email": "test_customer@example.com",
        "name": "Test Customer",
        "phone": "1234567890",
        "role": "customer",
        "pincode": "110001",
        "address": "123 Street",
        "password": "password123"
    }
    response = client.post("/api/auth/register", json=customer_data)
    assert response.status_code == 200
    res_data = response.json()
    assert "access_token" in res_data
    assert res_data["user"]["email"] == customer_data["email"]

    # Try duplicate registration
    response = client.post("/api/auth/register", json=customer_data)
    assert response.status_code == 400

    # Login
    login_data = {
        "email": "test_customer@example.com",
        "password": "password123"
    }
    response = client.post("/api/auth/login", json=login_data)
    assert response.status_code == 200
    assert "access_token" in response.json()

@pytest.mark.anyio
async def test_otp_flow(client):
    # Register first since mock database is fresh
    customer_data = {
        "email": "test_otp_customer@example.com",
        "name": "OTP Customer",
        "phone": "1234567890",
        "role": "customer",
        "pincode": "110001",
        "address": "123 Street",
        "password": "password123"
    }
    client.post("/api/auth/register", json=customer_data)

    # Request OTP
    response = client.post("/api/auth/otp/send", json={"email": "test_otp_customer@example.com", "purpose": "login"})
    assert response.status_code == 200

    # Retrieve OTP directly from mock database
    otp_record = await server.db.otps.find_one({"email": "test_otp_customer@example.com"})
    assert otp_record is not None
    otp_code = otp_record["otp"]

    # Verify OTP
    verify_data = {
        "email": "test_otp_customer@example.com",
        "otp": otp_code
    }
    response = client.post("/api/auth/otp/verify", json=verify_data)
    assert response.status_code == 200
    assert "access_token" in response.json()

@pytest.mark.anyio
async def test_cart_operations(client):
    user_id = "test_user_id"
    # Create product to add
    product_payload = {
        "id": "p_test_cart",
        "name": "Test Product Cart",
        "category_id": "c1",
        "price": 100.0,
        "stock": 10,
        "seller_id": "ret1"
    }
    client.post("/api/products", json=product_payload)

    # Get empty cart
    response = client.get(f"/api/cart/{user_id}")
    assert response.status_code == 200
    assert response.json()["items"] == []

    # Add to cart
    add_payload = {
        "product_id": "p_test_cart",
        "quantity": 2
    }
    response = client.post(f"/api/cart/{user_id}", json=add_payload)
    assert response.status_code == 200
    assert len(response.json()["items"]) == 1
    assert response.json()["items"][0]["product_id"] == "p_test_cart"
    assert response.json()["items"][0]["quantity"] == 2

    # Update item
    response = client.put(f"/api/cart/{user_id}/p_test_cart?quantity=5")
    assert response.status_code == 200
    assert response.json()["items"][0]["quantity"] == 5

    # Remove item
    response = client.delete(f"/api/cart/{user_id}/p_test_cart")
    assert response.status_code == 200
    assert response.json()["items"] == []

@pytest.mark.anyio
async def test_order_placement_and_stock_deduction(client):
    customer_id = "cust_order_test"
    retailer_id = "ret_order_test"

    # Create retailer and product
    product_payload = {
        "id": "p_order_test",
        "name": "Order Test Product",
        "category_id": "c1",
        "price": 50.0,
        "stock": 10,
        "seller_id": retailer_id
    }
    client.post("/api/products", json=product_payload)

    # Create customer user in db
    await server.db.users.insert_one({
        "id": customer_id,
        "email": "cust_order@example.com",
        "role": "customer",
        "name": "Cust Order"
    })

    # Place order
    order_payload = {
        "delivery_address": "123 Delivery Ln",
        "payment_method": "card",
        "card_last4": "1234",
        "items": [
            {
                "product_id": "p_order_test",
                "quantity": 3
            }
        ]
    }
    response = client.post(f"/api/orders/{customer_id}", json=order_payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["total_amount"] == 150.0
    assert res_data["payment_status"] == "paid"

    # Verify stock deducted
    prod = await server.db.products.find_one({"id": "p_order_test"})
    assert prod["stock"] == 7

@pytest.mark.anyio
async def test_wholesale_purchase_flow(client):
    retailer_id = "ret_purchase_test"
    wholesaler_id = "wh_purchase_test"
    product_id = "p_wh_test"

    # Insert users
    await server.db.users.insert_one({"id": retailer_id, "role": "retailer", "email": "ret_p@example.com", "name": "Retailer"})
    await server.db.users.insert_one({"id": wholesaler_id, "role": "wholesaler", "email": "wh_p@example.com", "name": "Wholesaler"})

    # Create wholesaler product
    await server.db.products.insert_one({
        "id": product_id,
        "name": "Wholesale Product",
        "category_id": "c1",
        "price": 100.0,
        "stock": 50,
        "seller_id": wholesaler_id
    })

    # Purchase payload
    purchase_payload = {
        "retailer_id": retailer_id,
        "wholesaler_id": wholesaler_id,
        "total_amount": 1000.0,
        "items": [
            {
                "product_id": product_id,
                "quantity": 10,
                "markup_percent": 30.0
            }
        ]
    }
    response = client.post("/api/purchase/from-wholesaler", json=purchase_payload)
    assert response.status_code == 200
    assert response.json()["status"] == "completed"

    # Check wholesaler stock deducted
    wh_prod = await server.db.products.find_one({"id": product_id})
    assert wh_prod["stock"] == 40

    # Check retailer product created with correct markup price (100 * 1.3 = 130)
    ret_prod = await server.db.products.find_one({
        "original_wh_product_id": product_id,
        "seller_id": retailer_id
    })
    assert ret_prod is not None
    assert ret_prod["stock"] == 10
    assert ret_prod["price"] == 130.0
