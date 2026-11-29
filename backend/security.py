"""Small application-layer firewall for THURSDAY.

This is defence in depth for the Free Render deployment; it is not a network
firewall or a replacement for an upstream WAF.
"""
from collections import deque
from threading import Lock
import os
import time
from urllib.parse import urlsplit

from starlette.datastructures import Headers, MutableHeaders
from starlette.requests import Request
from starlette.responses import JSONResponse


class _SlidingWindow:
    def __init__(self, max_keys: int = 4096) -> None:
        self._events: dict[tuple[str, str], deque[float]] = {}
        self._lock = Lock()
        self._max_keys = max_keys

    def allow(self, key: tuple[str, str], limit: int, window: int) -> tuple[bool, int]:
        now = time.monotonic()
        with self._lock:
            bucket = self._events.setdefault(key, deque())
            cutoff = now - window
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, int(window - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            if len(self._events) > self._max_keys:
                # Bound memory usage if many distinct clients send requests.
                stale_cutoff = now - max(window, 600)
                for old_key in list(self._events)[:512]:
                    events = self._events[old_key]
                    while events and events[0] <= stale_cutoff:
                        events.popleft()
                    if not events:
                        self._events.pop(old_key, None)
            return True, 0


_LIMITS = {
    "/api/chat": (12, 60),
    "/api/google/connect": (5, 600),
    "/api/google/callback": (10, 600),
    "/api/google/gmail/messages": (8, 60),
    "/api/google/calendar/events": (8, 60),
    "/api/google/disconnect": (4, 60),
    "/api/google/status": (30, 60),
    "/api/status": (60, 60),
}
_limiter = _SlidingWindow()


def _client_ip(scope: dict) -> str:
    client = scope.get("client")
    return str(client[0]) if client and client[0] else "unknown"


def _allowed_origins() -> set[str]:
    values = {
        "https://muhamadroshan07-coder.github.io",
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
    origins = ["'self'", "https://*.supabase.co", "wss://*.supabase.co"]
    raw = os.getenv("SUPABASE_URL", "").strip()
    if raw:
        parsed = urlsplit(raw)
        if parsed.scheme == "https" and parsed.netloc:
            origins.append(f"https://{parsed.netloc}")
            origins.append(f"wss://{parsed.netloc}")
    return " ".join(dict.fromkeys(origins))


class FirewallMiddleware:
    """Apply route-specific request limits and defensive response headers."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope, receive=receive)
        path = request.url.path
        if request.method in {"POST", "PUT", "PATCH", "DELETE"} and path.startswith("/api/"):
            origin = request.headers.get("origin")
            if origin and origin.rstrip("/") not in _allowed_origins():
                response = JSONResponse({"detail": "Request origin is not allowed."}, status_code=403)
                await response(scope, receive, send)
                return
            if not origin and path.startswith("/api/google/"):
                response = JSONResponse({"detail": "A trusted browser origin is required."}, status_code=403)
                await response(scope, receive, send)
                return

        if path.startswith("/api/"):
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > 1024 * 1024:
                        response = JSONResponse(
                            {"detail": "Request body is too large."},
                            status_code=413,
                        )
                        await response(scope, receive, send)
                        return
                except ValueError:
                    response = JSONResponse(
                        {"detail": "Invalid Content-Length header."},
                        status_code=400,
                    )
                    await response(scope, receive, send)
                    return

            policy = _LIMITS.get(path)
            if policy:
                allowed, retry_after = _limiter.allow(
                    (_client_ip(scope), path), policy[0], policy[1]
                )
                if not allowed:
                    response = JSONResponse(
                        {"detail": "Too many requests. Please wait and try again."},
                        status_code=429,
                        headers={"Retry-After": str(retry_after)},
                    )
                    await response(scope, receive, send)
                    return

        async def send_with_security_headers(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Referrer-Policy"] = "no-referrer"
                headers["Permissions-Policy"] = (
                    "camera=(self), microphone=(self), geolocation=(self)"
                )
                headers["X-Permitted-Cross-Domain-Policies"] = "none"
                headers["Content-Security-Policy"] = (
                    "default-src 'self'; "
                    "script-src 'self' https://cdn.jsdelivr.net; "
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                    "font-src 'self' https://fonts.gstatic.com data:; "
                    "img-src 'self' data: blob:; "
                    "media-src 'self' blob:; "
                    f"connect-src {_connect_sources()}; "
                    "form-action 'self' https://accounts.google.com; "
                    "base-uri 'self'; object-src 'none'; frame-ancestors 'none'"
                )
                if request.url.scheme == "https" or os.getenv("RENDER"):
                    headers["Strict-Transport-Security"] = (
                        "max-age=31536000; includeSubDomains"
                    )
                if path.startswith("/api/google/") or path.startswith("/api/chat"):
                    headers["Cache-Control"] = "no-store, max-age=0"
                    headers["Pragma"] = "no-cache"
            await send(message)

        await self.app(scope, receive, send_with_security_headers)
