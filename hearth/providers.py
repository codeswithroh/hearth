"""Which OpenRouter endpoints serve a model, and a spread of them to test."""

from __future__ import annotations

import httpx


def endpoints(model: str) -> list[dict]:
    r = httpx.get(f"https://openrouter.ai/api/v1/models/{model}/endpoints", timeout=30)
    r.raise_for_status()
    out = []
    for e in r.json()["data"]["endpoints"]:
        out.append({
            "tag": e.get("tag"),
            "provider": e.get("provider_name"),
            "quantization": e.get("quantization") or "unknown",
            "input_per_m": float(e["pricing"]["prompt"]) * 1e6,
            "output_per_m": float(e["pricing"]["completion"]) * 1e6,
            "tools": "tools" in (e.get("supported_parameters") or []),
            "strict_tools": "strict_tool_schemas" in (e.get("supported_parameters") or []),
            "uptime_1d": e.get("uptime_last_1d"),
        })
    return out


def spread(model: str, n: int = 8) -> list[str]:
    """Pick n healthy tool-capable endpoints that cover the price and quantization range."""
    eps = [e for e in endpoints(model) if e["tools"] and (e["uptime_1d"] or 0) >= 95 and e["tag"]]
    # Collapse duplicates of the same provider; keep the cheapest of each.
    seen: dict[str, dict] = {}
    for e in sorted(eps, key=lambda e: e["input_per_m"]):
        seen.setdefault(e["provider"], e)
    eps = sorted(seen.values(), key=lambda e: e["input_per_m"])
    if len(eps) <= n:
        return [e["tag"] for e in eps]
    picks = {0, len(eps) - 1}
    step = (len(eps) - 1) / (n - 1)
    picks |= {round(i * step) for i in range(n)}
    # Make sure each quantization class appears at least once.
    for q in {e["quantization"] for e in eps}:
        if not any(eps[i]["quantization"] == q for i in picks):
            picks.add(next(i for i, e in enumerate(eps) if e["quantization"] == q))
    return [eps[i]["tag"] for i in sorted(picks)][: n + 2]
