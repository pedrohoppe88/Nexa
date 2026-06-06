from django.http import JsonResponse, HttpRequest
from django.views.decorators.http import require_http_methods
from .middleware import login_required
from .db_inventory import (
    register_movement,
    get_batches_fefo,
    process_sale_stock_reduction,
    get_movements,
    get_stock_summary,
    create_loss_reason,
    list_loss_reasons,
    delete_loss_reason,
)
from decimal import Decimal
import json

@login_required
@require_http_methods(["GET", "POST"])
def inventory_movements_view(request: HttpRequest):
    account_id = request.account_id
    user_id = request.user_id # RN-019

    if request.method == "POST":
        try:
            data = json.loads(request.body)
            register_movement(
                account_id=account_id,
                product_id=data['productId'],
                type=data['type'],
                quantity=Decimal(str(data['quantity'])),
                batch_id=data.get('batchId'),
                reason=data.get('reason'),
                user_id=user_id
            )
            return JsonResponse({"ok": True}, status=201)
        except Exception as e:
            return JsonResponse({"error": str(e)}, status=400)
    
    # GET listagem de movimentos com filtros
    movement_type = request.GET.get("type")
    product_id = request.GET.get("productId")
    movements = get_movements(account_id, movement_type, product_id)
    return JsonResponse({"movements": movements})

@login_required
@require_http_methods(["GET"])
def inventory_stock_view(request: HttpRequest):
    account_id = request.account_id
    include_inactive = request.GET.get("includeInactive", "true").lower() == "true"
    stock = get_stock_summary(account_id, include_inactive)
    return JsonResponse({"stock": stock})

@login_required
@require_http_methods(["GET", "POST"])
def loss_reasons_view(request: HttpRequest):
    account_id = request.account_id
    
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            reason = create_loss_reason(account_id, data['name'], data.get('description'))
            return JsonResponse({"reason": reason}, status=201)
        except Exception as e:
            return JsonResponse({"error": str(e)}, status=400)
            
    only_active = request.GET.get("onlyActive", "true").lower() == "true"
    reasons = list_loss_reasons(account_id, only_active)
    return JsonResponse({"reasons": reasons})

@login_required
@require_http_methods(["DELETE"])
def loss_reason_detail_view(request: HttpRequest, reason_id: int):
    if delete_loss_reason(request.account_id, reason_id):
        return JsonResponse({"ok": True})
    return JsonResponse({"error": "not_found"}, status=404)

@login_required
@require_http_methods(["GET"])
def product_batches_view(request: HttpRequest, product_id: int):
    account_id = request.account_id
    batches = get_batches_fefo(account_id, product_id)
    return JsonResponse({"batches": batches})
