from django.urls import path
from nexa_backend.views import (
    health,
    products_view,
    product_detail_view,
)

urlpatterns = [
    path("api/health", health),
    path("api/products", products_view),
    path("api/products/<int:product_id>", product_detail_view),
]
