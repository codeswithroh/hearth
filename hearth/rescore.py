"""Re-check finished runs with the current checker, without calling any model.

Every model response's tool calls are in the row (`calls[*].tool_calls`). The
house and tools are deterministic, so replaying those calls in order through the
same tool validation rebuilds the exact final state the agent left behind.

    python -m hearth.rescore results/raw/as-shipped__z-ai_glm-5.3.jsonl
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

from agents import RunContextWrapper
from agents.tool_context import ToolContext

from .agent import TOOLS, HearthContext
from .house import House
from .tasks import TASKS_BY_ID

_BY_NAME = {t.name: t for t in TOOLS}


async def replay(row: dict) -> House:
    house = House()
    hc = HearthContext(house=house)
    for call in row["calls"]:
        for tc in call.get("tool_calls") or []:
            tool = _BY_NAME.get(tc["name"])
            if tool is None:
                continue
            ctx = ToolContext(context=hc, tool_name=tool.name, tool_call_id="replay", tool_arguments=tc["arguments"] or "{}")
            try:
                await tool.on_invoke_tool(ctx, tc["arguments"] or "{}")
            except Exception:
                pass
    return house


def main() -> None:
    for p in sys.argv[1:]:
        path = Path(p)
        rows = [json.loads(line) for line in path.read_text().splitlines() if line.strip()]
        changed = 0
        for r in rows:
            if r.get("error_kind"):
                continue  # the run itself failed (max turns, HTTP error): verdict stands
            house = asyncio.run(replay(r)) if "final_state" not in r else None
            state = r.get("final_state") or house.state
            ok, reason = TASKS_BY_ID[r["task"]].check(state, r.get("reply") or "")
            if ok != r["passed"]:
                changed += 1
            r["passed"], r["reason"], r["final_state"] = ok, reason, state
        path.write_text("".join(json.dumps(r) + "\n" for r in rows))
        print(f"{path}: {len(rows)} rows, {changed} verdicts changed")


if __name__ == "__main__":
    main()
