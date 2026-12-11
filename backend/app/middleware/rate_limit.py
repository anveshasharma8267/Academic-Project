"""In-memory sliding-window rate limiter middleware for API protection."""

from collections import defaultdict, deque
import time
from typing import Callable

from fastapi import Request, Response, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings


class SlidingWindowRateLimiter(BaseHTTPMiddleware):
    """Per-client sliding window rate limiter for FastAPI routes."""

    def __init__(self, app, requests_per_minute: int | None = None) -> None:
        super().__init__(app)
        self._limit = requests_per_minute or get_settings().RATE_LIMIT_REQUESTS_PER_MINUTE
        self._window_seconds = 60.0
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        if request.url.path in ("/api/health", "/api/readiness", "/docs", "/openapi.json"):
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        bucket = self._buckets[client_ip]

        while bucket and now - bucket[0] > self._window_seconds:
            bucket.popleft()

        if len(bucket) >= self._limit:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "detail": "Rate limit exceeded. Please wait before sending more requests.",
                    "error_code": "rate_limit_exceeded",
                },
            )

        bucket.append(now)
        return await call_next(request)
