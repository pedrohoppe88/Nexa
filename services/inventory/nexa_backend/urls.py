from django.urls import path, re_path
from nexa_backend.views import (
    inventory_movements_view,
    inventory_stock_view,
    loss_reasons_view,
    loss_reason_detail_view,
    product_batches_view,
)

urlpatterns = [
    re_path(r"^api/inventory/movements/?$", inventory_movements_view),
    re_path(r"^api/inventory/stock/?$", inventory_stock_view),
    re_path(r"^api/inventory/loss-reasons/?$", loss_reasons_view),
    re_path(r"^api/inventory/loss-reasons/(?P<reason_id>\d+)/?$", loss_reason_detail_view),
    re_path(r"^api/inventory/products/(?P<product_id>\d+)/batches/?$", product_batches_view),
]
