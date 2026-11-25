import json
from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import csrf_exempt

from nexa_backend.db_b2b import (
    list_batches,
    create_batch,
    get_b2b_showcase,
    create_b2b_order,
    list_b2b_orders,
    get_b2b_order,
    approve_b2b_order_fefo,
    pay_b2b_order_simulated,
    dispatch_b2b_order,
    reverse_trace_batch,
)
from nexa_backend.db_accounts import get_client_portal_context
from nexa_backend.views import _account_id_from_bearer, _json_body


def _no_store(response: JsonResponse) -> None:
    response["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    response["Pragma"] = "no-cache"
    response["Expires"] = "0"


@csrf_exempt
def b2b_batches_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if get_client_portal_context(account_id) is not None:
        return JsonResponse({"error": "forbidden"}, status=403)

    if request.method == "GET":
        product_id_param = request.GET.get("productId")
        product_id = int(product_id_param) if product_id_param and product_id_param.isdigit() else None
        batches = list_batches(account_id=account_id, product_id=product_id)
        res = JsonResponse({"batches": batches})
        _no_store(res)
        return res

    if request.method == "POST":
        data = _json_body(request)
        product_id = data.get("productId")
        batch_number = str(data.get("batchNumber") or "").strip()
        quantity = data.get("quantity")
        expiration_date = data.get("expirationDate")
        supplier_origin = data.get("supplierOrigin")
        location = data.get("location")
        harvest_year = data.get("harvestYear")

        if not product_id or not isinstance(product_id, int):
            return JsonResponse({"error": "invalid_product_id"}, status=400)
        if not batch_number or len(batch_number) > 60:
            return JsonResponse({"error": "invalid_batch_number"}, status=400)
        try:
            qty_val = float(quantity)
            if qty_val <= 0 or qty_val > 999999999:
                return JsonResponse({"error": "invalid_quantity"}, status=400)
        except (ValueError, TypeError):
            return JsonResponse({"error": "invalid_quantity"}, status=400)

        try:
            batch = create_batch(
                account_id=account_id,
                product_id=product_id,
                batch_number=batch_number,
                quantity=qty_val,
                expiration_date=str(expiration_date).strip() if expiration_date else None,
                supplier_origin=str(supplier_origin).strip() if supplier_origin else None,
                location=str(location).strip() if location else None,
                harvest_year=int(harvest_year) if harvest_year else None,
            )
            return JsonResponse({"batch": batch}, status=201)
        except Exception as e:
            return JsonResponse({"error": str(e)}, status=400)

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def b2b_showcase_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    if request.method == "GET":
        buyer = get_client_portal_context(account_id)
        if buyer is not None:
            if not buyer["active"] or buyer["supplier_account_id"] is None:
                return JsonResponse({"error": "forbidden"}, status=403)
            account_id = buyer["supplier_account_id"]
        items = get_b2b_showcase(account_id=account_id)
        res = JsonResponse({"showcase": items})
        _no_store(res)
        return res

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def b2b_orders_view(request: HttpRequest) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    buyer = get_client_portal_context(account_id)
    if buyer is not None:
        if not buyer["active"] or buyer["supplier_account_id"] is None:
            return JsonResponse({"error": "forbidden"}, status=403)
        account_id = buyer["supplier_account_id"]

    if request.method == "GET":
        client_id_param = request.GET.get("clientId")
        client_id = (
            buyer["client_id"]
            if buyer is not None
            else int(client_id_param) if client_id_param and client_id_param.isdigit() else None
        )
        status = request.GET.get("status")

        orders = list_b2b_orders(account_id=account_id, client_id=client_id, status=status)
        res = JsonResponse({"orders": orders})
        _no_store(res)
        return res

    if request.method == "POST":
        data = _json_body(request)
        client_id = buyer["client_id"] if buyer is not None else data.get("clientId")
        items = data.get("items")
        origin = "PORTAL" if buyer is not None else str(data.get("origin") or "PORTAL").strip().upper()
        notes = str(data.get("notes") or "").strip()

        if not client_id or not isinstance(client_id, int):
            return JsonResponse({"error": "invalid_client_id"}, status=400)
        if not items or not isinstance(items, list):
            return JsonResponse({"error": "items_required"}, status=400)

        try:
            order = create_b2b_order(
                account_id=account_id,
                client_id=client_id,
                items=items,
                origin=origin,
                notes=notes,
            )
            return JsonResponse({"order": order}, status=201)
        except ValueError as ve:
            return JsonResponse({"error": str(ve)}, status=422)
        except Exception as e:
            return JsonResponse({"error": str(e)}, status=400)

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def b2b_order_detail_view(request: HttpRequest, order_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    buyer = get_client_portal_context(account_id)
    if buyer is not None:
        if not buyer["active"] or buyer["supplier_account_id"] is None:
            return JsonResponse({"error": "forbidden"}, status=403)
        account_id = buyer["supplier_account_id"]

    if request.method == "GET":
        order = get_b2b_order(account_id=account_id, order_id=order_id)
        if not order or (buyer is not None and order["clientId"] != buyer["client_id"]):
            return JsonResponse({"error": "not_found"}, status=404)
        res = JsonResponse({"order": order})
        _no_store(res)
        return res

    return JsonResponse({"error": "method_not_allowed"}, status=405)


@csrf_exempt
def b2b_order_approve_view(request: HttpRequest, order_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if get_client_portal_context(account_id) is not None:
        return JsonResponse({"error": "forbidden"}, status=403)

    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    try:
        updated_order = approve_b2b_order_fefo(account_id=account_id, order_id=order_id)
        return JsonResponse({"order": updated_order, "message": "Ordem aprovada e lotes FEFO reservados com sucesso."})
    except ValueError as ve:
        # Invariante de QA: estoque insuficiente ou erro de validação retorna 422
        return JsonResponse({"error": str(ve)}, status=422)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
def b2b_order_payment_view(request: HttpRequest, order_id: int) -> JsonResponse:
    buyer_account_id = _account_id_from_bearer(request)
    if buyer_account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)

    buyer = get_client_portal_context(buyer_account_id)
    if buyer is None:
        return JsonResponse({"error": "forbidden"}, status=403)
    if not buyer["active"] or buyer["supplier_account_id"] is None:
        return JsonResponse({"error": "forbidden"}, status=403)
    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    try:
        paid_order = pay_b2b_order_simulated(
            account_id=buyer["supplier_account_id"],
            order_id=order_id,
            client_id=buyer["client_id"],
        )
        return JsonResponse(
            {
                "order": paid_order,
                "message": "Pagamento simulado confirmado e venda registrada para a fornecedora.",
            }
        )
    except ValueError as ve:
        return JsonResponse({"error": str(ve)}, status=422)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
def b2b_order_dispatch_view(request: HttpRequest, order_id: int) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if get_client_portal_context(account_id) is not None:
        return JsonResponse({"error": "forbidden"}, status=403)

    if request.method != "POST":
        return JsonResponse({"error": "method_not_allowed"}, status=405)

    data = _json_body(request)
    carrier = str(data.get("carrier") or "").strip()
    tracking_code = str(data.get("trackingCode") or "").strip()
    notes = str(data.get("notes") or "").strip()

    if not carrier:
        return JsonResponse({"error": "carrier_required"}, status=400)
    if not tracking_code:
        return JsonResponse({"error": "tracking_code_required"}, status=400)

    try:
        dispatched_order = dispatch_b2b_order(
            account_id=account_id,
            order_id=order_id,
            carrier=carrier,
            tracking_code=tracking_code,
            notes=notes,
        )
        return JsonResponse({"order": dispatched_order, "message": "Ordem despachada e estoque baixado com sucesso."})
    except ValueError as ve:
        return JsonResponse({"error": str(ve)}, status=422)
    except Exception as e:
        return JsonResponse({"error": str(e)}, status=400)


@csrf_exempt
def b2b_trace_view(request: HttpRequest, batch_identifier: str) -> JsonResponse:
    account_id = _account_id_from_bearer(request)
    if account_id is None:
        return JsonResponse({"error": "unauthorized"}, status=401)
    if get_client_portal_context(account_id) is not None:
        return JsonResponse({"error": "forbidden"}, status=403)

    if request.method == "GET":
        trace = reverse_trace_batch(account_id=account_id, batch_identifier=batch_identifier)
        res = JsonResponse({"trace": trace})
        _no_store(res)
        return res

    return JsonResponse({"error": "method_not_allowed"}, status=405)
