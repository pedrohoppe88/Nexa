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

