from django.urls import path, re_path
from nexa_backend.views import (
    health,
    products_view,
    product_detail_view,
)

urlpatterns = [
    re_path(r"^api/health/?$", health),
    re_path(r"^api/products/?$", products_view),
    re_path(r"^api/products/(?P<product_id>\d+)/?$", product_detail_view),
]
