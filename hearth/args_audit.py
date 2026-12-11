"""Classify every tool call's raw arguments by serving provider.

    python -m hearth.args_audit results/raw/*.jsonl
"""
from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path


def classify(arguments: str | None) -> str:
    try:
        args = json.loads(arguments or "{}")
    except Exception:
        return "unparseable_json"
    if not isinstance(args, dict):
        return "not_an_object"
    kinds = set()
    for v in args.values():
        if isinstance(v, str):
            if v == "null":
                kinds.add("null_as_string")
            elif v == "None":
                kinds.add("python_none_as_string")
            elif len(v) >= 2 and v[0] == '"' and v[-1] == '"':
                kinds.add("double_encoded_string")
    return ",".join(sorted(kinds)) or "clean"


def main() -> None:
    stats: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    examples: dict[tuple[str, str], str] = {}
    for p in sys.argv[1:]:
        for line in Path(p).read_text().splitlines():
            r = json.loads(line)
            for c in r["calls"]:
                for tc in c.get("tool_calls") or []:
                    k = classify(tc["arguments"])
                    prov = f"{r['model']} @ {c.get('provider')}"
                    stats[prov][k] += 1
                    stats[prov]["_total"] += 1
                    examples.setdefault((prov, k), f"{tc['name']} {tc['arguments']}")
    print("| Model @ provider | Tool calls | Clean | `\"null\"` string | `\"None\"` string | Double-encoded strings |")
    print("| --- | --- | --- | --- | --- | --- |")
    for prov, s in sorted(stats.items(), key=lambda kv: -(kv[1]["_total"] - kv[1]["clean"]) / kv[1]["_total"]):
        nulls = sum(v for k, v in s.items() if "null_as_string" in k)
        nones = sum(v for k, v in s.items() if "python_none" in k)
        dbl = sum(v for k, v in s.items() if "double_encoded" in k)
        print(f"| {prov} | {s['_total']} | {s['clean']} | {nulls} | {nones} | {dbl} |")
    print()
    for (prov, k), ex in examples.items():
        if k != "clean":
            print(f"- {prov} [{k}]: `{ex}`")


if __name__ == "__main__":
    main()
