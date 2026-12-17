"""Build the site data in explorer/ from the Sentry run.

explorer-data.js holds every task with the spans that explain it, for the dashboard (explorer.html).
landing-data.js holds the few traces and totals the landing page (index.html) replays.

    uv run python -m hearth.explorer_data
"""
from __future__ import annotations

import collections
import glob
import json
import re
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


MODE_WORD = re.compile(r"\b(cool|heat|eco)\b", re.I)
LAB_TASKS = {"office_72f_cool": "mode", "kitchen_off": "color", "office_eco": "mode"}
LAB_ROUTES = ["cloudflare", "wafer/us", "z-ai/fp8", "decart/fp4"]


def _state(step: dict, prompt: str) -> str:
    """Same rules as stepState() in explorer/app.js."""
    if not step["ok"]:
        return "bad"
    if step["repaired"]:
        return "rep"
    if step["name"] == "set_climate" and MODE_WORD.search(prompt) and re.search(r'"mode"\s*:\s*null', step["args"] or ""):
        return "lost"
    return "ok"


def _excerpt(think: str) -> str:
    """One whole sentence from the reasoning, word for word: the last one that names what was asked."""
    parts = [p.strip() for p in re.split(r"(?<=[.?!])\s+(?=[A-Z])|\n+", think) if p.strip().endswith((".", "?"))]
    named = [p for p in parts if re.search(r"cool|eco|null|off", p) and 25 < len(p) < 190]
    return (named or parts or [""])[-1]


def _landing(tasks: list[dict]) -> dict:
    groups: dict[tuple, dict] = {}
    for n, t in enumerate(tasks, 1):
        g = groups.setdefault((t["variant"], t["model"], t["route"]), {
            "v": t["variant"], "m": t["model"], "r": t["route"], "host": "", "pass": 0, "calls": 0,
            "bad": 0, "lost": 0, "rep": 0, "cost": 0, "cells": []})
        states = [_state(s, t["prompt"]) for s in t["steps"] if s["t"] == "tool"]
        refused = not t["passed"] and "400" in t["reason"]
        g["host"] = "Default routing" if t["route"] == "default" else g["host"] or (t["hosts"] or [""])[0]
        g["pass"] += t["passed"]
        g["calls"] += len(states)
        for k in ("bad", "lost", "rep"):
            g[k] += states.count(k)
        g["cost"] += t["cost"] or 0
        g["cells"].append([t["id"], "x" if refused else ("r" if "rep" in states else "p") if t["passed"]
                           else "l" if "lost" in states else "f", n])
    for g in groups.values():
        g["cost"] = round(g["cost"] / len(g["cells"]), 5)
        g["cells"].sort()
    lab = {}
    for t in tasks:
        if t["id"] in LAB_TASKS and t["route"] in LAB_ROUTES and t["variant"] == "as-shipped" and "glm" in t["model"]:
            steps = [{"k": "think", "s": s["s"], "text": _excerpt(s["think"])} if s["t"] == "chat" else
                     {"k": "call", "name": s["name"], "args": s["args"], "st": _state(s, t["prompt"])} for s in t["steps"]]
            lab[f"{t['id']}|{t['route']}"] = {"pass": t["passed"], "seconds": t["seconds"], "calls": t["calls"],
                                              "reply": t["reply"], "steps": steps}
    names = {}
    for t in tasks:
        names[t["id"]] = t["prompt"]
    return {"groups": list(groups.values()), "lab": lab, "fields": LAB_TASKS, "prompts": names,
            "total": len(tasks)}


def build(results: str = "results/raw", out: str = "explorer") -> None:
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
    site = Path(out)
    site.mkdir(parents=True, exist_ok=True)
    for name, var, value in (("explorer-data.js", "HEARTH_RUNS", tasks), ("landing-data.js", "HEARTH", _landing(tasks))):
        body = json.dumps(value, separators=(",", ":"), ensure_ascii=False)
        (site / name).write_text(f"window.{var}={body};\n")
    size = (site / "explorer-data.js").stat().st_size // 1024
    print(f"{len(tasks)} tasks, {sum(len(t['steps']) for t in tasks)} steps -> {site}/explorer-data.js ({size} KB)")


if __name__ == "__main__":
    build()
