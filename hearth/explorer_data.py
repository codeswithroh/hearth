"""Build explorer/data.json: every task from the Sentry run, with the spans that explain it.

    uv run python -m hearth.explorer_data
"""
from __future__ import annotations

import collections
import glob
import json
from pathlib import Path

from .house import INITIAL_STATE
from .tasks import TASKS_BY_ID


def _v(a: dict, k: str):
    x = a.get(k)
    return x.get("value") if isinstance(x, dict) else x


def _spans(paths: list[str]) -> dict[str, list[dict]]:
    by_trace: dict[str, list[dict]] = collections.defaultdict(list)
    for p in paths:
        for line in open(p):
            try:
                env = json.loads(line)
            except Exception:
                continue
            for s in env.get("items", []):
                op = _v(s.get("attributes", {}), "sentry.op")
                if op in ("gen_ai.chat", "gen_ai.execute_tool"):
                    by_trace[s["trace_id"]].append(s)
    return by_trace


def _diff(state: dict) -> list[str]:
    out = []
    for group, items in state.items():
        base = INITIAL_STATE.get(group)
        if isinstance(items, dict):
            for name, val in items.items():
                b = base.get(name) if isinstance(base, dict) else None
                if isinstance(val, dict) and isinstance(b, dict):
                    for k, v in val.items():
                        if b.get(k) != v:
                            out.append(f"{group}.{name}.{k}: {b.get(k)} → {v}")
                elif b != val:
                    out.append(f"{group}.{name}: {b} → {val}")
        elif base != items:
            out.append(f"{group}: {base} → {items}")
    return out


def build(results: str = "results/raw", out: str = "explorer/data.json") -> None:
    spans = _spans(sorted(glob.glob(f"{results.rsplit('/', 1)[0]}/sentry/spans_*.jsonl")))
    tasks = []
    for f in sorted(glob.glob(f"{results}/*__*.jsonl")):
        for line in open(f):
            r = json.loads(line)
            steps = []
            for s in sorted(spans.get(r.get("trace_id"), []), key=lambda s: s["start_timestamp"]):
                a = s["attributes"]
                if _v(a, "sentry.op") == "gen_ai.chat":
                    reasoning, calls = "", []
                    try:
                        for m in json.loads(_v(a, "gen_ai.output.messages") or "[]"):
                            for part in m.get("parts", []):
                                if part.get("type") == "reasoning":
                                    reasoning = part.get("content", "")
                    except Exception:
                        pass
                    steps.append({"t": "chat", "host": _v(a, "openrouter.provider"),
                                  "s": round(s["end_timestamp"] - s["start_timestamp"], 2),
                                  "cost": _v(a, "openrouter.cost_usd"),
                                  "est": _v(a, "gen_ai.cost.total_tokens"),
                                  "think": reasoning[:700]})
                else:
                    steps.append({"t": "tool", "name": _v(a, "gen_ai.tool.name"),
                                  "args": _v(a, "gen_ai.tool.call.arguments"),
                                  "result": str(_v(a, "gen_ai.tool.call.result") or "")[:240],
                                  "ok": s.get("status") != "error",
                                  "repaired": _v(a, "hearth.args_repaired"),
                                  "host": _v(a, "openrouter.provider")})
            task = TASKS_BY_ID[r["task"]]
            tasks.append({"id": r["task"], "prompt": task.prompt, "model": r["model"], "variant": r["variant"],
                          "route": r.get("route") or "default", "passed": r["passed"], "reason": r["reason"],
                          "reply": (r.get("reply") or "")[:300], "cost": r["cost"], "seconds": r["seconds"],
                          "tin": r.get("input_tokens"), "tout": r.get("output_tokens"), "calls": r.get("llm_calls"),
                          "hosts": r.get("providers") or [], "changes": _diff(r.get("final_state") or {}),
                          "steps": steps})
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps({"tasks": tasks}, separators=(",", ":"))
    Path(out).write_text(data)
    template = Path(out).parent / "template.html"
    if template.exists():
        page = template.read_text().replace("__DATA__", data.replace("</", "<\\/"))
        (Path(out).parent / "index.html").write_text(page)
    print(f"{len(tasks)} tasks, {sum(len(t['steps']) for t in tasks)} steps -> {out} ({Path(out).stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build()
