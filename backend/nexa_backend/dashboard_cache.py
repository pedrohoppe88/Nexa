import time

from django.core.cache import cache


DASHBOARD_CACHE_TTL_SECONDS = 15


def dashboard_cache_key(account_id: int) -> str:
    return f"dashboard-summary:{int(account_id)}"


def dashboard_cache_lock_key(account_id: int) -> str:
    return f"dashboard-summary-lock:{int(account_id)}"


def get_dashboard_summary(account_id: int) -> dict | None:
    return cache.get(dashboard_cache_key(account_id))


def set_dashboard_summary(account_id: int, summary: dict) -> None:
    cache.set(
        dashboard_cache_key(account_id),
        summary,
        timeout=DASHBOARD_CACHE_TTL_SECONDS,
    )


def invalidate_dashboard_summary(account_id: int) -> None:
    cache.delete(dashboard_cache_key(account_id))
    cache.delete(dashboard_cache_lock_key(account_id))


def acquire_dashboard_cache_lock(account_id: int) -> bool:
    return cache.add(dashboard_cache_lock_key(account_id), True, timeout=5)


def wait_for_dashboard_summary(account_id: int, attempts: int = 10) -> dict | None:
    for _ in range(attempts):
        summary = get_dashboard_summary(account_id)
        if summary is not None:
            return summary
        time.sleep(0.05)
    return None


def release_dashboard_cache_lock(account_id: int) -> None:
    cache.delete(dashboard_cache_lock_key(account_id))
