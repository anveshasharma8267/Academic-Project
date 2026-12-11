"""Double-submit CSRF protection for HttpOnly cookie-authenticated mutations."""

import hmac
from typing import Callable

from fastapi import Request, Response, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.utils.security import ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME


_UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
_CSRF_EXEMPT_PATHS = {"/api/auth/login", "/api/auth/register"}


class CSRFCookieMiddleware(BaseHTTPMiddleware):
    """Validate X-CSRF-Token against CSRF cookie whenever cookie auth is used."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        if request.method in _UNSAFE_METHODS and request.url.path not in _CSRF_EXEMPT_PATHS:
            auth_header = request.headers.get("Authorization", "")
            has_bearer = auth_header.lower().startswith("bearer ")
            has_cookie_session = bool(request.cookies.get(ACCESS_COOKIE_NAME))

            if has_cookie_session and not has_bearer:
                cookie_csrf = request.cookies.get(CSRF_COOKIE_NAME, "")
                header_csrf = request.headers.get("X-CSRF-Token", "")
                if not cookie_csrf or not header_csrf or not hmac.compare_digest(cookie_csrf, header_csrf):
                    return JSONResponse(
                        status_code=status.HTTP_403_FORBIDDEN,
                        content={
                            "detail": "CSRF token missing or invalid.",
                            "error_code": "csrf_validation_failed",
                        },
                    )

        return await call_next(request)
