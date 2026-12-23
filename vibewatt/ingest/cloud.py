"""Cloud sessions (Claude Code on the web, Cowork remote).

These never touch local disk, so there is nothing to discover. Input is a
session listing captured with ``vibewatt harvest --file``.
"""

from __future__ import annotations

# One listing is held in memory before it is written, so bound both its bytes and
# its entries. 10,000 sessions is 100 pages of the API's limit=100.
MAX_LISTING_BYTES = 16 * 1024 * 1024
MAX_LISTING_SESSIONS = 10_000


def parse(payload: object) -> list[dict]:
    """Normalise a listing (bare list or ``{"data": [...]}``) to session dicts."""
    entries = payload.get("data") if isinstance(payload, dict) else payload
    if not isinstance(entries, list):
        return []
    return [e for e in entries if isinstance(e, dict)]
