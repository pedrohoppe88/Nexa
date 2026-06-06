from django.urls import path, re_path
from nexa_backend.views import (
    health,
    clients_view,
    client_detail_view,
    client_purchases_view,
    client_purchase_detail_view,
)

urlpatterns = [
    re_path(r"^api/health/?$", health),
    re_path(r"^api/clients/?$", clients_view),
    re_path(r"^api/clients/(?P<client_id>\d+)/?$", client_detail_view),
    re_path(r"^api/clients/(?P<client_id>\d+)/purchases/?$", client_purchases_view),
    re_path(r"^api/clients/(?P<client_id>\d+)/purchases/(?P<purchase_id>\d+)/?$", client_purchase_detail_view),
]
