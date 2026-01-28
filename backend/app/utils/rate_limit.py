import time
from typing import Dict

from fastapi import HTTPException

RATE_LIMIT_STORAGE: Dict[str, list[float]] = {}


def rate_limit(identifier: str, limit: int = 60, period: int = 60) -> None:
    now = time.time()
    recent = [ts for ts in RATE_LIMIT_STORAGE.get(identifier, []) if ts > now - period]
    recent.append(now)
    RATE_LIMIT_STORAGE[identifier] = recent
    if len(recent) > limit:
        raise HTTPException(429, "Too many requests")
