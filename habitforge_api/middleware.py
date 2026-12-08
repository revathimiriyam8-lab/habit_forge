"""
Server-side Bearer Authentication Middleware for HabitForge Django API.

Enforces signed Bearer token authentication on all protected workspace endpoints
and all data-mutating routes while keeping health, auth endpoints, and read-only
landing page store preview accessible prior to sign-in.
"""
from __future__ import annotations

from typing import Callable

from django.http import HttpRequest, HttpResponse

from .auth import require_authenticated
from .storage import get_storage

_PUBLIC_ROUTES = {
    ("GET", "/api/health"),
    ("GET", "/api/auth/status"),
    ("POST", "/api/auth/register"),
    ("POST", "/api/auth/login"),
    ("POST", "/api/auth/logout"),
    ("GET", "/api/store"),
}


class LocalBearerAuthMiddleware:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        path = request.path.rstrip("/") or "/"
        method = request.method.upper()

        if path.startswith("/api/"):
            if (method, path) not in _PUBLIC_ROUTES:
                user, err_resp = require_authenticated(request, get_storage())
                if err_resp is not None:
                    return err_resp
                setattr(request, "habitforge_user", user)

        return self.get_response(request)
