from django.http import HttpResponse
from django.urls import path, re_path
from nexa_backend.views import (
    health,
    privacy_consents_view,
    privacy_delete_view,
    clients_view,
    client_detail_view,
    client_purchases_view,
    client_purchase_detail_view,
    sales_view,
    dashboard_summary_view,
    whatsapp_inbound_view,
    whatsapp_send_view,
    whatsapp_status_view,
    whatsapp_qr_view,
)
from nexa_backend.openapi import OPENAPI_SPEC

def swagger_ui_view(_):
    return HttpResponse("""<!doctype html><html><head><title>Nexa API Docs</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist/swagger-ui.css" /></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist/swagger-ui-bundle.js"></script><script>window.onload = function() { SwaggerUIBundle({ url: '/api/schema/openapi.json', dom_id: '#swagger-ui', presets: [SwaggerUIBundle.presets.apis], layout: 'BaseLayout' }) }</script></body></html>""", content_type="text/html")

def openapi_json_view(_):
    import json
    return HttpResponse(json.dumps(OPENAPI_SPEC), content_type="application/json")

urlpatterns = [
    re_path(r"^api/health/?$", health),
    re_path(r"^api/privacy/consents/?$", privacy_consents_view),
    re_path(r"^api/privacy/delete/?$", privacy_delete_view),
    re_path(r"^api/clients/?$", clients_view),
    re_path(r"^api/clients/(?P<client_id>\d+)/?$", client_detail_view),
    re_path(r"^api/clients/(?P<client_id>\d+)/purchases/?$", client_purchases_view),
    re_path(r"^api/clients/(?P<client_id>\d+)/purchases/(?P<purchase_id>\d+)/?$", client_purchase_detail_view),
    re_path(r"^api/sales/?$", sales_view),
    re_path(r"^api/dashboard/summary/?$", dashboard_summary_view),
    re_path(r"^api/whatsapp/inbound/?$", whatsapp_inbound_view),
    re_path(r"^api/whatsapp/send/?$", whatsapp_send_view),
    re_path(r"^api/whatsapp/status/?$", whatsapp_status_view),
    re_path(r"^api/whatsapp/qr/?$", whatsapp_qr_view),
    re_path(r"^api/docs/?$", swagger_ui_view),
    re_path(r"^api/schema/openapi.json/?$", openapi_json_view),
]
