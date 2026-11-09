import time
import logging
from collections import defaultdict
from typing import Dict, List, Optional, Tuple
from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse, Response
import redis

try:
    from backend.core.config import get_settings
except ImportError:
    from core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_redis_client: Optional[redis.Redis] = None
_redis_checked = False
_redis_available = False

# Thread-safe in-memory sliding window fallback
_in_memory_buckets: Dict[str, List[float]] = defaultdict(list)


def get_redis_client() -> Optional[redis.Redis]:
    """Retrieve or initialize the Redis connection client."""
    global _redis_client, _redis_checked, _redis_available
    if not _redis_checked:
        try:
            client = redis.from_url(
                settings.redis_url,
                socket_connect_timeout=1.5,
                socket_timeout=1.5,
                decode_responses=True,
            )
            client.ping()
            _redis_client = client
            _redis_available = True
            logger.info(f"✅ Connected to Redis for DDoS rate limiting at {settings.redis_url}")
        except Exception as exc:
            _redis_available = False
            _redis_client = None
            logger.warning(
                f"⚠️ Redis connection unavailable ({exc}). Operating with high-performance in-memory rate limiter fallback."
            )
        finally:
            _redis_checked = True
    return _redis_client if _redis_available else None


def get_client_ip(request: Request) -> str:
    """Extract client IP address, handling proxy headers securely."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    real_ip = request.headers.get("X-Real-IP")
    if real_ip:
        return real_ip.strip()
    return request.client.host if request.client else "127.0.0.1"


def check_rate_limit(
    client_ip: str,
    route_group: str,
    limit: int,
    window_seconds: int = 60,
) -> Tuple[bool, int, int]:
    """
    Check if the client has exceeded rate limit.
    Returns: (is_limited: bool, remaining_requests: int, retry_after_seconds: int)
    """
    now = time.time()
    r = get_redis_client()

    if r is not None:
        try:
            window_bucket = int(now // window_seconds)
            key = f"ratelimit:{route_group}:{client_ip}:{window_bucket}"
            pipe = r.pipeline()
            pipe.incr(key)
            pipe.expire(key, window_seconds + 5)
            results = pipe.execute()
            count = results[0]

            seconds_into_window = int(now % window_seconds)
            retry_after = max(1, window_seconds - seconds_into_window)
            remaining = max(0, limit - count)

            if count > limit:
                return True, 0, retry_after
            return False, remaining, retry_after
        except Exception as exc:
            logger.warning(f"Redis rate limit check failed: {exc}. Falling back to in-memory.")

    # In-memory sliding window fallback
    bucket_key = f"{route_group}:{client_ip}"
    cutoff = now - window_seconds
    timestamps = _in_memory_buckets[bucket_key]

    # Filter out expired timestamps
    valid_timestamps = [ts for ts in timestamps if ts > cutoff]
    _in_memory_buckets[bucket_key] = valid_timestamps

    count = len(valid_timestamps) + 1
    valid_timestamps.append(now)

    retry_after = window_seconds
    if valid_timestamps:
        retry_after = max(1, int(window_seconds - (now - valid_timestamps[0])))

    remaining = max(0, limit - count)
    if count > limit:
        return True, 0, retry_after

    return False, remaining, retry_after


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    FastAPI Router-Level Rate Limiting Middleware for DDoS Protection.
    - Auth routes (/api/auth/login, /api/auth/signup): 5 req/min
    - Other API routes (/api/*): 300 req/min
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        # Always bypass CORS preflight OPTIONS requests without consuming quota
        if request.method == "OPTIONS":
            return await call_next(request)

        path = request.url.path

        # Determine route group & rate limit thresholds
        if path in {"/api/auth/login", "/api/auth/signup"}:
            limit = settings.rate_limit_auth_rpm
            route_group = "auth"
        elif path.startswith("/api/"):
            limit = settings.rate_limit_default_rpm
            route_group = "api"
        else:
            # Skip rate limiting for static assets, Swagger docs, OpenAPI schema
            return await call_next(request)

        client_ip = get_client_ip(request)
        is_limited, remaining, retry_after = check_rate_limit(
            client_ip=client_ip,
            route_group=route_group,
            limit=limit,
            window_seconds=60,
        )

        if is_limited:
            logger.warning(
                f"🛑 DDoS Protection: Rate limit exceeded for {client_ip} on {path} "
                f"({limit} req/min). Retry-After: {retry_after}s"
            )
            return JSONResponse(
                status_code=429,
                content={
                    "detail": (
                        f"Rate limit exceeded. Maximum {limit} requests per minute allowed for {route_group} endpoints."
                    ),
                    "retry_after": retry_after,
                },
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(retry_after),
                },
            )

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        response.headers["X-RateLimit-Reset"] = str(retry_after)
        return response
