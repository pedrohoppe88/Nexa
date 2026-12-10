from django.contrib import admin
from django.urls import path
from django.views.generic.base import RedirectView

from nexa_backend.views import (
    admin_users_view,
    admin_user_detail_view,
    audit_logs_view,
    client_purchase_detail_view,
    client_purchases_view,
    client_detail_view,
    client_options_view,
    clients_view,
    client_portal_access_view,
    dashboard_summary_view,
    favicon_view,
    health,
    inventory_alerts_view,
    inventory_movements_view,
    inventory_stock_view,
    login_view,
    logout_view,
    loss_reason_detail_view,
    loss_reasons_view,
    me_view,
    openapi_schema_view,
    privacy_consents_view,
    privacy_delete_view,
    product_batches_view,
    product_detail_view,
    product_options_view,
    products_view,
    finance_categories_view,
    finance_category_detail_view,
    finance_payment_method_detail_view,
    finance_payment_methods_view,
    finance_payable_pay_view,
    finance_payables_view,
    finance_receivable_pay_view,
    finance_receivables_view,
    finance_transactions_view,
    finance_transaction_detail_view,
    finance_summary_view,
    refresh_view,
    register_view,
    sales_view,
    swagger_ui_view,
    whatsapp_inbound_view,
    whatsapp_qr_view,
    whatsapp_send_view,
    whatsapp_status_view,
    ai_proxy_view,
)
from nexa_backend.views_b2b import (
    b2b_batches_view,
    b2b_showcase_view,
    b2b_orders_view,
    b2b_order_detail_view,
    b2b_order_approve_view,
    b2b_order_payment_view,
    b2b_order_dispatch_view,
    b2b_trace_view,
)


from django.http import HttpResponse
from django.urls import path as _path

from nexa_backend.openapi import OPENAPI_SPEC


def _swagger_ui_html() -> str:
    # Minimal Swagger UI (no extra dependencies)
    return """
<!doctype html>
<html>
  <head>
    <meta charset=\"utf-8\" />
    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
    <title>Nexa API Docs</title>
    <link rel=\"stylesheet\" href=\"https://unpkg.com/swagger-ui-dist/swagger-ui.css\" />
  </head>
  <body>
    <div id=\"swagger-ui\"></div>
    <script src=\"https://unpkg.com/swagger-ui-dist/swagger-ui-bundle.js\"></script>
    <script>
      window.onload = function() {
        SwaggerUIBundle({
          url: '/api/schema/openapi.json',
          dom_id: '#swagger-ui',
          presets: [SwaggerUIBundle.presets.apis],
          layout: 'BaseLayout'
        })
      }
    </script>
  </body>
</html>
"""


def swagger_ui(_: object) -> HttpResponse:
    return HttpResponse(_swagger_ui_html(), content_type="text/html; charset=utf-8")


def openapi_json(_: object) -> HttpResponse:
    import json

    return HttpResponse(
        json.dumps(OPENAPI_SPEC),
        content_type="application/json; charset=utf-8",
    )


urlpatterns = [
    path("", RedirectView.as_view(url="/api/docs", permanent=False)),
    path("favicon.ico", favicon_view),
    path("admin/", admin.site.urls),
    path("api/health", health),
    path("api/schema", openapi_schema_view),
    path("api/docs", swagger_ui_view),
    path("api/auth/register", register_view),
    path("api/auth/login", login_view),
    path("api/auth/refresh", refresh_view),
    path("api/auth/logout", logout_view),
    path("api/auth/me", me_view),
    path("api/privacy/consents", privacy_consents_view),
    path("api/privacy/delete", privacy_delete_view),
    path("api/clients", clients_view),
    path("api/clients/options", client_options_view),
    path("api/clients/<int:client_id>/portal-access", client_portal_access_view),
    path("api/clients/<int:client_id>", client_detail_view),
    path("api/clients/<int:client_id>/purchases", client_purchases_view),
    path("api/clients/<int:client_id>/purchases/<int:purchase_id>", client_purchase_detail_view),
    path("api/products", products_view),
    path("api/products/options", product_options_view),
    path("api/products/<int:product_id>", product_detail_view),
    path("api/finance/categories", finance_categories_view),
    path("api/finance/categories/<int:category_id>", finance_category_detail_view),
    path("api/finance/payment-methods", finance_payment_methods_view),
    path("api/finance/payment-methods/<int:method_id>", finance_payment_method_detail_view),
    path("api/finance/receivables", finance_receivables_view),
    path("api/finance/receivables/<int:receivable_id>/pay", finance_receivable_pay_view),
    path("api/finance/payables", finance_payables_view),
    path("api/finance/payables/<int:payable_id>/pay", finance_payable_pay_view),
    path("api/finance/transactions", finance_transactions_view),
    path("api/finance/transactions/<int:transaction_id>", finance_transaction_detail_view),
    path("api/finance/summary", finance_summary_view),
    path("api/inventory/movements", inventory_movements_view),
    path("api/inventory/stock", inventory_stock_view),
    path("api/inventory/alerts", inventory_alerts_view),
    path("api/inventory/loss-reasons", loss_reasons_view),
    path("api/inventory/loss-reasons/<int:reason_id>", loss_reason_detail_view),
    path("api/inventory/products/<int:product_id>/batches", product_batches_view),
    path("api/sales", sales_view),
    path("api/dashboard/summary", dashboard_summary_view),
    path("api/audit-logs", audit_logs_view),
    path("api/admin/users", admin_users_view),
    path("api/admin/users/<int:target_id>", admin_user_detail_view),
    path("api/whatsapp/inbound", whatsapp_inbound_view),
    path("api/whatsapp/send", whatsapp_send_view),
    path("api/whatsapp/status", whatsapp_status_view),
    path("api/whatsapp/qr", whatsapp_qr_view),
    # AI Service proxy
    path("api/ai/<path:path>", ai_proxy_view),
    path("api/ai", ai_proxy_view),
    # B2B Supply Chain & Expedição
    path("api/b2b/lotes", b2b_batches_view),
    path("api/b2b/vitrine", b2b_showcase_view),
    path("api/b2b/ordens", b2b_orders_view),
    path("api/b2b/ordens/<int:order_id>", b2b_order_detail_view),
    path("api/b2b/ordens/<int:order_id>/aprovar", b2b_order_approve_view),
    path("api/b2b/ordens/<int:order_id>/pagar", b2b_order_payment_view),
    path("api/b2b/ordens/<int:order_id>/despachar", b2b_order_dispatch_view),
    path("api/b2b/rastreabilidade/<str:batch_identifier>", b2b_trace_view),
    # Swagger/OpenAPI
    _path("api/docs/", swagger_ui),
    _path("api/schema/openapi.json", openapi_json),
]

