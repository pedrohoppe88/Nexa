import json
from contextlib import nullcontext
from datetime import date
from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.test import RequestFactory, SimpleTestCase

from nexa_backend import db_accounts, db_inventory, views_b2b
from nexa_backend.views import client_portal_access_view, inventory_alerts_view


BUYER_ACCOUNT_ID = 101
SUPPLIER_ACCOUNT_ID = 202
BUYER_CLIENT_ID = 303


class ClientPortalAccountResetTests(SimpleTestCase):
    @patch("nexa_backend.db_accounts.clear_login_failures")
    @patch("nexa_backend.db_accounts.connection")
    @patch("nexa_backend.db_accounts.transaction")
    def test_password_reset_clears_previous_login_lockout(
        self,
        transaction_module,
        connection_module,
        clear_login_failures,
    ):
        transaction_module.atomic.return_value = nullcontext()
        cursor = MagicMock()
        connection_module.cursor.return_value.__enter__.return_value = cursor
        cursor.fetchone.side_effect = [
            ("Buyer", "buyer@example.com", "Company", "ativo"),
            (BUYER_ACCOUNT_ID,),
        ]

        result = db_accounts.create_or_reset_client_portal_account(
            supplier_account_id=SUPPLIER_ACCOUNT_ID,
            client_id=BUYER_CLIENT_ID,
            password="NewStrongPassword123!",
        )

        self.assertEqual(result["action"], "updated")
        clear_login_failures.assert_called_once_with(identifier="buyer@example.com")


def buyer_context():
    return {
        "active": True,
        "client_id": BUYER_CLIENT_ID,
        "supplier_account_id": SUPPLIER_ACCOUNT_ID,
    }


class BuyerPortalAccessTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()

    @patch("nexa_backend.views_b2b.get_client_portal_context", side_effect=lambda _: buyer_context())
    @patch("nexa_backend.views_b2b.get_b2b_showcase", return_value=[{"id": 1, "name": "Produto"}])
    @patch("nexa_backend.views_b2b._account_id_from_bearer", return_value=BUYER_ACCOUNT_ID)
    def test_buyer_catalog_uses_supplier_account(self, _account_id, get_showcase, _buyer_context_mock):
        response = views_b2b.b2b_showcase_view(self.factory.get("/api/b2b/vitrine"))

        self.assertEqual(response.status_code, 200)
        get_showcase.assert_called_once_with(account_id=SUPPLIER_ACCOUNT_ID)

    @patch("nexa_backend.views_b2b.get_client_portal_context", side_effect=lambda _: buyer_context())
    @patch("nexa_backend.views_b2b.list_b2b_orders", return_value=[])
    @patch("nexa_backend.views_b2b._account_id_from_bearer", return_value=BUYER_ACCOUNT_ID)
    def test_buyer_order_list_ignores_requested_client_id(self, _account_id, list_orders, _buyer_context_mock):
        request = self.factory.get("/api/b2b/ordens?clientId=999")
        response = views_b2b.b2b_orders_view(request)

        self.assertEqual(response.status_code, 200)
        list_orders.assert_called_once_with(
            account_id=SUPPLIER_ACCOUNT_ID,
            client_id=BUYER_CLIENT_ID,
            status=None,
        )

    @patch("nexa_backend.views_b2b.get_client_portal_context", side_effect=lambda _: buyer_context())
    @patch("nexa_backend.views_b2b.create_b2b_order", return_value={"id": 55})
    @patch("nexa_backend.views_b2b._account_id_from_bearer", return_value=BUYER_ACCOUNT_ID)
    def test_buyer_order_creation_uses_linked_client(self, _account_id, create_order, _buyer_context_mock):
        request = self.factory.post(
            "/api/b2b/ordens",
            data=json.dumps(
                {
                    "clientId": 999,
                    "origin": "INTERNO",
                    "items": [{"productId": 1, "quantity": 2}],
                }
            ),
            content_type="application/json",
        )
        response = views_b2b.b2b_orders_view(request)

        self.assertEqual(response.status_code, 201)
        create_order.assert_called_once_with(
            account_id=SUPPLIER_ACCOUNT_ID,
            client_id=BUYER_CLIENT_ID,
            items=[{"productId": 1, "quantity": 2}],
            origin="PORTAL",
            notes="",
        )

    @patch("nexa_backend.views_b2b.get_client_portal_context", side_effect=lambda _: buyer_context())
    @patch("nexa_backend.views_b2b.get_b2b_order", return_value={"id": 50, "clientId": 999})
    @patch("nexa_backend.views_b2b._account_id_from_bearer", return_value=BUYER_ACCOUNT_ID)
    def test_buyer_cannot_read_another_clients_order(self, _account_id, get_order, _buyer_context_mock):
        response = views_b2b.b2b_order_detail_view(
            self.factory.get("/api/b2b/ordens/50"),
            order_id=50,
        )

        self.assertEqual(response.status_code, 404)
        get_order.assert_called_once_with(account_id=SUPPLIER_ACCOUNT_ID, order_id=50)

    @patch("nexa_backend.views_b2b.get_client_portal_context", side_effect=lambda _: buyer_context())
    @patch("nexa_backend.views_b2b.approve_b2b_order_fefo")
    @patch("nexa_backend.views_b2b._account_id_from_bearer", return_value=BUYER_ACCOUNT_ID)
    def test_buyer_cannot_approve_orders(self, _account_id, approve_order, _buyer_context_mock):
        response = views_b2b.b2b_order_approve_view(
            self.factory.post("/api/b2b/ordens/50/aprovar"),
            order_id=50,
        )

        self.assertEqual(response.status_code, 403)
        approve_order.assert_not_called()

    @patch("nexa_backend.views_b2b.get_client_portal_context", return_value=None)
    @patch("nexa_backend.views_b2b.pay_b2b_order_simulated")
    @patch("nexa_backend.views_b2b._account_id_from_bearer", return_value=SUPPLIER_ACCOUNT_ID)
    def test_supplier_cannot_mark_b2b_order_as_paid(self, _account_id, pay_order, _buyer_context_mock):
        response = views_b2b.b2b_order_payment_view(
            self.factory.post("/api/b2b/ordens/50/pagar"),
            order_id=50,
        )

        self.assertEqual(response.status_code, 403)
        pay_order.assert_not_called()

    @patch("nexa_backend.views_b2b.get_client_portal_context", side_effect=lambda _: buyer_context())
    @patch(
        "nexa_backend.views_b2b.pay_b2b_order_simulated",
        return_value={"id": 50, "paymentStatus": "pago"},
    )
    @patch("nexa_backend.views_b2b._account_id_from_bearer", return_value=BUYER_ACCOUNT_ID)
    def test_buyer_payment_uses_only_the_linked_client_and_supplier(
        self,
        _account_id,
        pay_order,
        _buyer_context_mock,
    ):
        response = views_b2b.b2b_order_payment_view(
            self.factory.post("/api/b2b/ordens/50/pagar"),
            order_id=50,
        )

        self.assertEqual(response.status_code, 200)
        pay_order.assert_called_once_with(
            account_id=SUPPLIER_ACCOUNT_ID,
            order_id=50,
            client_id=BUYER_CLIENT_ID,
        )
        self.assertEqual(json.loads(response.content)["order"]["paymentStatus"], "pago")

    @patch("nexa_backend.views.get_client_portal_context", return_value=None)
    @patch(
        "nexa_backend.views.create_or_reset_client_portal_account",
        return_value={"id": 10, "email": "buyer@example.com", "action": "created"},
    )
    @patch("nexa_backend.views._account_id_from_bearer", return_value=SUPPLIER_ACCOUNT_ID)
    def test_supplier_can_create_access_without_returning_password(
        self,
        _account_id,
        create_access,
        _buyer_context_mock,
    ):
        password = "StrongPassword123!"
        request = self.factory.post(
            "/api/clients/303/portal-access",
            data=json.dumps({"password": password}),
            content_type="application/json",
        )
        response = client_portal_access_view(request, client_id=BUYER_CLIENT_ID)

        self.assertEqual(response.status_code, 201)
        self.assertNotIn(password, response.content.decode("utf-8"))
        create_access.assert_called_once_with(
            supplier_account_id=SUPPLIER_ACCOUNT_ID,
            client_id=BUYER_CLIENT_ID,
            password=password,
        )


class InventoryAlertsTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()

    @patch("nexa_backend.db_inventory.connection")
    def test_inventory_alerts_calculate_stock_levels_and_batch_expiry(self, connection_module):
        cursor = MagicMock()
        connection_module.cursor.return_value.__enter__.return_value = cursor
        stock_columns = ["product_id", "product_name", "sku", "quantity", "stock_min", "unit"]
        batch_columns = [
            "batch_id", "product_id", "product_name", "sku", "batch_number",
            "expiration_date", "quantity", "unit", "days_until_expiration",
        ]

        def set_columns(query, _params):
            cursor.description = [
                (column,) for column in (stock_columns if "FROM public.products p" in query else batch_columns)
            ]

        cursor.execute.side_effect = set_columns
        cursor.fetchall.side_effect = [
            [
                (1, "Produto crítico", "SKU-1", Decimal("0"), Decimal("5"), "un"),
                (2, "Produto baixo", "SKU-2", Decimal("5"), Decimal("5"), "un"),
                (3, "Produto atenção", "SKU-3", Decimal("8"), Decimal("5"), "un"),
                (4, "Mínimo não definido", "SKU-4", Decimal("0"), Decimal("0"), "un"),
                (5, "Estoque negativo", "SKU-5", Decimal("-1"), Decimal("5"), "un"),
            ],
            [
                (10, 3, "Produto atenção", "SKU-3", "LOTE-10", date(2026, 1, 1), Decimal("2"), "un", -1),
                (11, 3, "Produto atenção", "SKU-3", "LOTE-11", date(2026, 1, 2), Decimal("3"), "un", 0),
            ],
        ]

        alerts = db_inventory.get_inventory_alerts(SUPPLIER_ACCOUNT_ID, expiration_window_days=30)

        stock_alerts = [alert for alert in alerts if alert["type"] == "stock"]
        expiration_alerts = [alert for alert in alerts if alert["type"] == "expiration"]
        self.assertEqual(
            [alert["severity"] for alert in stock_alerts],
            ["critical", "low", "medium", "critical", "critical"],
        )
        self.assertEqual(
            [alert["suggestedRestockQuantity"] for alert in stock_alerts],
            [10.0, 5.0, 2.0, 0.0, 11.0],
        )
        self.assertEqual([alert["severity"] for alert in expiration_alerts], ["expired", "expiring"])
        self.assertEqual(expiration_alerts[1]["daysUntilExpiration"], 0)
        self.assertEqual(cursor.execute.call_args_list[0].args[1], [SUPPLIER_ACCOUNT_ID])
        self.assertEqual(cursor.execute.call_args_list[1].args[1], [SUPPLIER_ACCOUNT_ID, 30])

    @patch("nexa_backend.views.get_inventory_alerts", return_value=[])
    @patch("nexa_backend.views._account_id_from_bearer", return_value=SUPPLIER_ACCOUNT_ID)
    def test_inventory_alerts_endpoint_scopes_request_to_authenticated_account(
        self,
        _account_id,
        get_alerts,
    ):
        response = inventory_alerts_view(self.factory.get("/api/inventory/alerts"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(json.loads(response.content), {"alerts": [], "expiryWindowDays": 30})
        get_alerts.assert_called_once_with(SUPPLIER_ACCOUNT_ID, expiration_window_days=30)

    @patch("nexa_backend.views._account_id_from_bearer", return_value=None)
    def test_inventory_alerts_endpoint_rejects_unauthenticated_request(self, _account_id):
        response = inventory_alerts_view(self.factory.get("/api/inventory/alerts"))

        self.assertEqual(response.status_code, 401)
