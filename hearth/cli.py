"""hearth ask "turn off the kitchen lights"      one request, traced
hearth providers z-ai/glm-5.3                  who serves a model, at what quantization and price
hearth bench --model z-ai/glm-5.3 --variant as-shipped --routes spread:8 --repeats 2
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
from pathlib import Path


def _load_env() -> None:
    p = Path(".env")
    if p.exists():
        for line in p.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"'))


def main() -> None:
    _load_env()
    ap = argparse.ArgumentParser(prog="hearth")
    sub = ap.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("ask")
    a.add_argument("text")
    a.add_argument("--model", default="z-ai/glm-5.3")
    a.add_argument("--route", default=None)
    a.add_argument("--variant", default="fixed")

    p = sub.add_parser("providers")
    p.add_argument("model")

    b = sub.add_parser("bench")
    b.add_argument("--model", required=True)
    b.add_argument("--variant", default="as-shipped")
    b.add_argument("--routes", default="default", help="comma list of endpoint tags, 'default', or spread:N")
    b.add_argument("--repeats", type=int, default=1)
    b.add_argument("--tasks", default="", help="comma list of task ids (default: all)")
    b.add_argument("--concurrency", type=int, default=4)
    b.add_argument("--env", default=None, help="Sentry environment (default: the variant)")

    args = ap.parse_args()

    if args.cmd == "providers":
        from .providers import endpoints

        for e in sorted(endpoints(args.model), key=lambda e: e["input_per_m"]):
            print(f"{e['tag']:32} {e['provider']:18} {e['quantization']:8} in ${e['input_per_m']:.3f}/M out ${e['output_per_m']:.3f}/M "
                  f"tools={e['tools']} strict={e['strict_tools']} up1d={e['uptime_1d']}")
        return

    from . import tracing
    from .bench import VARIANTS, run_matrix, run_task
    from .tasks import TASKS, TASKS_BY_ID, Task

    if args.cmd == "ask":
        tracing.init_sentry(environment="demo", real_cost=True)
        from .agent import openrouter_client

        task = Task("adhoc", args.text, {})
        row = asyncio.run(run_task(task, model=args.model, route=args.route, variant=VARIANTS[args.variant],
                                   run_id="demo", client=openrouter_client()))
        import sentry_sdk

        sentry_sdk.flush(10)
        print(row["reply"])
        print(json.dumps({k: row[k] for k in ("providers", "llm_calls", "tool_calls", "tool_failures", "cost", "seconds")}))
        return

    if args.cmd == "bench":
        if args.routes.startswith("spread:"):
            from .providers import spread

            routes: list[str | None] = list(spread(args.model, int(args.routes.split(":")[1])))
        else:
            routes = [None if r == "default" else r for r in args.routes.split(",")]
        print("routes:", routes)
        tracing.init_sentry(environment=args.env or args.variant, real_cost=VARIANTS[args.variant].name == "fixed")
        tasks = [TASKS_BY_ID[t] for t in args.tasks.split(",")] if args.tasks else TASKS
        asyncio.run(run_matrix(args.model, routes, args.variant, repeats=args.repeats, tasks=tasks,
                               concurrency=args.concurrency))


if __name__ == "__main__":
    main()
