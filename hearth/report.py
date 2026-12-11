"""Turn results/raw/*.jsonl into the tables used in the write-up.

    python -m hearth.report results/raw/as-shipped__z-ai_glm-5.3.jsonl [...]
"""

from __future__ import annotations

import json
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

import httpx


def listed_price(model: str) -> tuple[float, float]:
    """The single per-model price OpenRouter publishes (one of the inputs Sentry prices from)."""
    for m in httpx.get("https://openrouter.ai/api/v1/models", timeout=30).json()["data"]:
        if m["id"] == model:
            return float(m["pricing"]["prompt"]), float(m["pricing"]["completion"])
    return 0.0, 0.0


def pct(xs: list[float], p: float) -> float:
    if not xs:
        return float("nan")
    xs = sorted(xs)
    k = (len(xs) - 1) * p
    lo, hi = int(k), min(int(k) + 1, len(xs) - 1)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


def load(paths: list[str]) -> list[dict]:
    rows = []
    for p in paths:
        rows += [json.loads(line) for line in Path(p).read_text().splitlines() if line.strip()]
    return rows


def table(rows: list[dict]) -> str:
    model = rows[0]["model"]
    pin, pout = listed_price(model)
    by_route: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_route[r["route"]].append(r)
    out = [f"### {model} ({rows[0]['variant']})\n",
           "| Route | Served by | Tasks passed | Failed tool calls | p50 / p95 call latency | Reasoning tokens per call (median) | Billed per task | Listed-price estimate per task |",
           "| --- | --- | --- | --- | --- | --- | --- | --- |"]

    def key(item):
        rs = item[1]
        return (item[0] != "default", -sum(r["passed"] for r in rs) / len(rs))

    for route, rs in sorted(by_route.items(), key=key):
        calls = [c for r in rs for c in r["calls"]]
        ok_calls = [c for c in calls if c.get("status") == 200 and c.get("input_tokens") is not None]
        lat = [c["seconds"] for c in ok_calls]
        reasoning = [c.get("reasoning_tokens") or 0 for c in ok_calls]
        billed = sum(float(c.get("cost") or 0) for c in calls) / len(rs)
        est = sum((c["input_tokens"] or 0) * pin + (c["output_tokens"] or 0) * pout for c in ok_calls) / len(rs)
        served = Counter(c.get("provider") or "?" for c in calls)
        served_s = ", ".join(f"{p} {n}" for p, n in served.most_common(4)) + (" …" if len(served) > 4 else "")
        tool_calls = sum(r["tool_calls"] for r in rs)
        tool_fail = sum(r["tool_failures"] for r in rs)
        passed = sum(r["passed"] for r in rs)
        out.append(
            f"| `{route}` | {served_s} | {passed}/{len(rs)} | {tool_fail}/{tool_calls} | {pct(lat, .5):.2f} s / {pct(lat, .95):.2f} s | "
            f"{statistics.median(reasoning) if reasoning else 0:.0f} | ${billed:.5f} | ${est:.5f} |"
        )
    return "\n".join(out)


def failures(rows: list[dict]) -> str:
    out = ["\n#### Why tasks failed\n", "| Route | Task | Reason |", "| --- | --- | --- |"]
    for r in sorted(rows, key=lambda r: (r["route"], r["task"])):
        if not r["passed"]:
            out.append(f"| `{r['route']}` | {r['task']} | {r['reason'][:140].replace('|', '/')} |")
    kinds = Counter(f["kind"] for r in rows for f in r["tool_failure_detail"])
    if kinds:
        out.append(f"\nFailed tool calls by kind: {dict(kinds)}")
    return "\n".join(out)


def main() -> None:
    rows = load(sys.argv[1:])
    print(table(rows))
    print(failures(rows))


if __name__ == "__main__":
    main()
