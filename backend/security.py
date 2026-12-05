"""Application-layer request firewall for the THURSDAY API.

This is defence in depth for the FastAPI application. It is not a host firewall,
router firewall, distributed rate limiter, or replacement for an upstream WAF.
"""
from collections import OrderedDict, deque
from threading import Lock
import os
import time
from urllib.parse import urlsplit

from starlette.datastructures import MutableHeaders
from starlette.requests import Request
from starlette.responses import JSONResponse


MAX_API_BODY_BYTES = 1024 * 1024
DEFAULT_API_LIMIT = (120, 60)
ROUTE_LIMITS = {
    "/api/chat": (12, 60),
    "/api/status": (30, 60),
}


class _BodyTooLarge(Exception):
    """Raised when a streamed request exceeds the configured body limit."""


class _SlidingWindow:
    """Bounded, process-local sliding-window request counter."""

    def __init__(self, max_keys: int = 4096) -> None:
        self._events: OrderedDict[tuple[str, str], deque[float]] = OrderedDict()
        self._lock = Lock()
        self._max_keys = max(64, max_keys)

    def allow(self, key: tuple[str, str], limit: int, window: int) -> tuple[bool, int]:
        now = time.monotonic()
        with self._lock:
            bucket = self._events.get(key)
            if bucket is None:
                bucket = deque()
                self._events[key] = bucket
            else:
                self._events.move_to_end(key)

            cutoff = now - window
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= limit:
                retry_after = max(1, int(window - (now - bucket[0])))
                return False, retry_after

            bucket.append(now)
            while len(self._events) > self._max_keys:
                self._events.popitem(last=False)
            return True, 0


_limiter = _SlidingWindow()


def _client_ip(scope: dict) -> str:
    client = scope.get("client")
    return str(client[0]) if client and client[0] else "unknown"


def _allowed_origins() -> set[str]:
    values = {
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    }
    values.update(
        item.strip().rstrip("/")
        for item in os.getenv("THURSDAY_ALLOWED_ORIGINS", "").split(",")
        if item.strip()
    )
    return values


def _connect_sources() -> str:
    origins = [
        "'self'",
        "https://*.supabase.co",
        "wss://*.supabase.co",
        "https://storage.googleapis.com",
        "https://cdn.jsdelivr.net",
    ]
    raw = os.getenv("SUPABASE_URL", "").strip()
    if raw:
        parsed = urlsplit(raw)
        if parsed.scheme == "https" and parsed.netloc:
            origins.append(f"https://{parsed.netloc}")
            origins.append(f"wss://{parsed.netloc}")
    return " ".join(dict.fromkeys(origins))


class FirewallMiddleware:
    """Apply request validation, bounded rate limits and defensive headers."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope, receive=receive)
        path = request.url.path
        is_api = path.startswith("/api/")
        mutating = request.method in {"POST", "PUT", "PATCH", "DELETE"}

        if is_api and mutating:
            origin = request.headers.get("origin")
            if origin and origin.rstrip("/") not in _allowed_origins():
                response = JSONResponse(
                    {"detail": "Request origin is not allowed."},
                    status_code=403,
                )
                await response(scope, receive, send)
                return

            # A missing Origin combined with cross-site Fetch Metadata is not
            # accepted for state-changing API requests.
            fetch_site = request.headers.get("sec-fetch-site", "").lower()
            if not origin and fetch_site == "cross-site":
                response = JSONResponse(
                    {"detail": "Cross-site state-changing requests are not allowed."},
                    status_code=403,
                )
                await response(scope, receive, send)
                return

        if is_api:
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > MAX_API_BODY_BYTES:
                        response = JSONResponse(
                            {"detail": "Request body is too large."},
                            status_code=413,
                        )
                        await response(scope, receive, send)
                        return
                    if int(content_length) < 0:
                        raise ValueError
                except ValueError:
                    response = JSONResponse(
                        {"detail": "Invalid Content-Length header."},
                        status_code=400,
                    )
                    await response(scope, receive, send)
                    return

            policy = ROUTE_LIMITS.get(path, DEFAULT_API_LIMIT)
            allowed, retry_after = _limiter.allow(
                (_client_ip(scope), path),
                policy[0],
                policy[1],
            )
            if not allowed:
                response = JSONResponse(
                    {"detail": "Too many requests. Please wait and try again."},
                    status_code=429,
                    headers={"Retry-After": str(retry_after)},
                )
                await response(scope, receive, send)
                return

        bytes_received = 0

        async def receive_with_body_limit():
            nonlocal bytes_received
            message = await receive()
            if is_api and message["type"] == "http.request":
                bytes_received += len(message.get("body", b""))
                if bytes_received > MAX_API_BODY_BYTES:
                    raise _BodyTooLarge
            return message

        async def send_with_security_headers(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Referrer-Policy"] = "no-referrer"
                headers["X-Permitted-Cross-Domain-Policies"] = "none"
                headers["X-DNS-Prefetch-Control"] = "off"
                headers["Cross-Origin-Opener-Policy"] = "same-origin"
                headers["Cross-Origin-Resource-Policy"] = "same-origin"
                headers["Permissions-Policy"] = (
                    "camera=(self), microphone=(self), geolocation=(self)"
                )
                headers["Content-Security-Policy"] = (
                    "default-src 'self'; "
                    "script-src 'self' https://cdn.jsdelivr.net 'wasm-unsafe-eval'; "
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                    "font-src 'self' https://fonts.gstatic.com data:; "
                    "img-src 'self' data: blob:; worker-src 'self' blob:; "
                    "media-src 'self' blob:; "
                    f"connect-src {_connect_sources()}; "
                    "form-action 'self'; "
                    "base-uri 'self'; object-src 'none'; frame-ancestors 'none'"
                )
                if request.url.scheme == "https":
                    headers["Strict-Transport-Security"] = (
                        "max-age=31536000; includeSubDomains"
                    )
                if is_api:
                    headers["Cache-Control"] = "no-store, max-age=0"
                    headers["Pragma"] = "no-cache"
            await send(message)

        try:
            await self.app(scope, receive_with_body_limit, send_with_security_headers)
        except _BodyTooLarge:
            response = JSONResponse(
                {"detail": "Request body is too large."},
                status_code=413,
            )
            await response(scope, receive, send_with_security_headers)
