from django.contrib import admin
from django.urls import path
from django.views.generic.base import RedirectView

from nexa_backend.views import (
    client_purchase_detail_view,
    client_purchases_view,
    client_detail_view,
    clients_view,
    dashboard_summary_view,
    favicon_view,
    health,
    login_view,
    logout_view,
    me_view,
    openapi_schema_view,
    privacy_consents_view,
    privacy_delete_view,
    product_detail_view,
    products_view,
    refresh_view,
    register_view,
    sales_view,
    swagger_ui_view,
    whatsapp_inbound_view,
    whatsapp_qr_view,
    whatsapp_send_view,
    whatsapp_status_view,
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
    path("api/clients/<int:client_id>", client_detail_view),
    path("api/clients/<int:client_id>/purchases", client_purchases_view),
    path("api/clients/<int:client_id>/purchases/<int:purchase_id>", client_purchase_detail_view),
    path("api/products", products_view),
    path("api/products/<int:product_id>", product_detail_view),
    path("api/sales", sales_view),
    path("api/dashboard/summary", dashboard_summary_view),
    path("api/whatsapp/inbound", whatsapp_inbound_view),
    path("api/whatsapp/send", whatsapp_send_view),
    path("api/whatsapp/status", whatsapp_status_view),
    path("api/whatsapp/qr", whatsapp_qr_view),
    # Swagger/OpenAPI
    _path("api/docs/", swagger_ui),
    _path("api/schema/openapi.json", openapi_json),
]

