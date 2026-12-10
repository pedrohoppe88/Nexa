"""Minimal OpenAPI + Swagger UI integration.

This project does not currently use Django REST Framework.
We expose a static OpenAPI spec for the known endpoints and mount Swagger UI.

If later you switch to DRF, we can generate this automatically.
"""

from __future__ import annotations

OPENAPI_SPEC = {
    "openapi": "3.0.3",
    "info": {
        "title": "Nexa API",
        "version": "1.0.0",
    },
    "paths": {
        "/api/health": {
            "get": {
                "summary": "Health check",
                "responses": {"200": {"description": "OK"}},
            }
        },
        "/api/clients": {
            "get": {
                "summary": "List clients with pagination",
                "parameters": [
                    {
                        "name": "page",
                        "in": "query",
                        "schema": {"type": "integer", "minimum": 1, "default": 1},
                    },
                    {
                        "name": "pageSize",
                        "in": "query",
                        "schema": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50},
                    },
                    {
                        "name": "q",
                        "in": "query",
                        "schema": {"type": "string", "maxLength": 120},
                    },
                    {
                        "name": "status",
                        "in": "query",
                        "schema": {"type": "string", "enum": ["ativo", "inativo"]},
                    },
                ],
                "responses": {
                    "200": {
                        "description": "Paginated client list",
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "properties": {
                                        "clients": {"type": "array", "items": {"type": "object"}},
                                        "pagination": {
                                            "type": "object",
                                            "properties": {
                                                "page": {"type": "integer"},
                                                "pageSize": {"type": "integer"},
                                                "totalItems": {"type": "integer"},
                                                "totalPages": {"type": "integer"},
                                                "statusCounts": {
                                                    "type": "object",
                                                    "properties": {
                                                        "active": {"type": "integer"},
                                                        "inactive": {"type": "integer"},
                                                    },
                                                },
                                            },
                                        },
                                    },
                                }
                            }
                        },
                        "/api/clients/options": {
                            "get": {
                                "summary": "List lightweight client options",
                                "responses": {
                                    "200": {"description": "Client options"},
                                    "401": {"description": "Unauthorized"},
                                },
                            }
                        },
                        "/api/products": {
                            "get": {
                                "summary": "List products with pagination",
                                "parameters": [
                                    {"name": "page", "in": "query", "schema": {"type": "integer", "minimum": 1, "default": 1}},
                                    {"name": "pageSize", "in": "query", "schema": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50}},
                                    {"name": "q", "in": "query", "schema": {"type": "string", "maxLength": 120}},
                                    {"name": "status", "in": "query", "schema": {"type": "string", "enum": ["ativo", "inativo"]}},
                                    {"name": "category", "in": "query", "schema": {"type": "string", "maxLength": 120}},
                                ],
                                "responses": {
                                    "200": {"description": "Paginated products"},
                                    "400": {"description": "Invalid pagination"},
                                    "401": {"description": "Unauthorized"},
                                },
                            }
                        },
                        "/api/products/options": {
                            "get": {
                                "summary": "List lightweight product options",
                                "responses": {
                                    "200": {"description": "Product options"},
                                    "401": {"description": "Unauthorized"},
                                },
                            }
                        },
                        "/api/inventory/stock": {
                            "get": {
                                "summary": "List stock with pagination",
                                "parameters": [
                                    {"name": "page", "in": "query", "schema": {"type": "integer", "minimum": 1, "default": 1}},
                                    {"name": "pageSize", "in": "query", "schema": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50}},
                                    {"name": "includeInactive", "in": "query", "schema": {"type": "boolean", "default": True}},
                                    {"name": "q", "in": "query", "schema": {"type": "string", "maxLength": 120}},
                                ],
                                "responses": {
                                    "200": {"description": "Paginated stock"},
                                    "400": {"description": "Invalid pagination"},
                                    "401": {"description": "Unauthorized"},
                                },
                            }
                        },
                        "/api/sales": {
                            "get": {
                                "summary": "List sales with pagination",
                                "parameters": [
                                    {"name": "page", "in": "query", "schema": {"type": "integer", "minimum": 1, "default": 1}},
                                    {"name": "pageSize", "in": "query", "schema": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50}},
                                    {"name": "q", "in": "query", "schema": {"type": "string", "maxLength": 120}},
                                    {"name": "clientId", "in": "query", "schema": {"type": "integer", "minimum": 1}},
                                    {"name": "from", "in": "query", "schema": {"type": "string", "format": "date-time"}},
                                    {"name": "to", "in": "query", "schema": {"type": "string", "format": "date-time"}},
                                    {"name": "status", "in": "query", "schema": {"type": "string", "enum": ["pendente", "pago", "cancelado"]}},
                                ],
                                "responses": {
                                    "200": {"description": "Paginated sales"},
                                    "400": {"description": "Invalid pagination or filters"},
                                    "401": {"description": "Unauthorized"},
                                },
                            }
                        },
                    },
                    "400": {"description": "Invalid pagination"},
                    "401": {"description": "Unauthorized"},
                },
            }
        },
        "/api/auth/register": {
            "post": {
                "summary": "Register account",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "properties": {
                                    "email": {"type": "string"},
                                    "password": {"type": "string"},
                                    "name": {"type": "string"},
                                    "company": {"type": "string"},
                                    "termsAccepted": {"type": "boolean"},
                                    "privacyAccepted": {"type": "boolean"},
                                },
                                "required": [
                                    "email",
                                    "password",
                                    "name",
                                    "company",
                                    "termsAccepted",
                                    "privacyAccepted",
                                ],
                            }
                        }
                    },
                },
                "responses": {
                    "200": {"description": "Success"},
                    "400": {"description": "Invalid payload"},
                    "401": {"description": "Unauthorized"},
                    "409": {"description": "Email exists"},
                },
            }
        },
        "/api/auth/login": {
            "post": {
                "summary": "Login",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "properties": {
                                    "email": {"type": "string"},
                                    "password": {"type": "string"},
                                },
                                "required": ["email", "password"],
                            }
                        }
                    },
                },
                "responses": {
                    "200": {"description": "Success"},
                    "400": {"description": "Invalid payload"},
                    "401": {"description": "Invalid credentials"},
                    "405": {"description": "Method not allowed"},
                },
            }
        },
    },
}

