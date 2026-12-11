"""Provider roulette: run the task suite against one model on many OpenRouter
endpoints and record, per task, what the house ended up like and what each
model call cost and returned. Every task is one Sentry trace and one Sentry
conversation, and the checker's verdict is a `gen_ai.decide` span in it.
"""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import sentry_sdk
import sentry_sdk.ai
from agents import Runner, set_tracing_disabled
from agents.exceptions import MaxTurnsExceeded, ModelBehaviorError

from . import tracing
from .agent import HearthContext, build_agent, openrouter_client
from .house import House
from .tasks import TASKS, Task

set_tracing_disabled(True)  # Sentry is the trace backend; skip the SDK's own exporter


@dataclass
class Variant:
    """How the agent is configured for a run."""

    name: str
    repair_errors: bool = False       # tell the model what was wrong with a rejected call
    guard_args: bool = False          # undo known provider serialization bugs at the tool boundary
    mark_span_errors: bool = False    # mark rejected calls as failed spans ourselves
    require_parameters: bool = False  # OpenRouter: only providers that honour every request parameter


VARIANTS = {
    "as-shipped": Variant("as-shipped"),
    "repair": Variant("repair", repair_errors=True),
    "fixed": Variant("fixed", repair_errors=True, mark_span_errors=True, guard_args=True),
}


def _decision_span(task: Task, ok: bool, reason: str, agent_name: str = "hearth") -> None:
    with sentry_sdk.start_span(
        name="decide hearth/state-checker",
        attributes={
            "sentry.op": "gen_ai.decide",
            "gen_ai.operation.name": "decide",
            "gen_ai.request.model": "hearth/state-checker",
            "gen_ai.provider.name": "hearth",
            "gen_ai.agent.name": agent_name,
            "gen_ai.input.messages": json.dumps([{
                "type": "evaluation",
                "state": f"Request: {task.prompt}\nFinal house diff check: {reason}",
                "questions": {
                    "task_done": {"type": "boolean", "instructions": "Did the house end up exactly as the user asked, with nothing else changed?"},
                }}]),
        },
    ) as span:
        span.set_attribute("gen_ai.response.model", "hearth/state-checker")
        span.set_attribute("gen_ai.output.messages", json.dumps([{
            "type": "evaluation",
            "answers": {"task_done": {"type": "boolean", "probability": 1.0 if ok else 0.0}},
        }]))


async def run_task(task: Task, *, model: str, route: str | None, variant: Variant, run_id: str,
                   client, max_turns: int = 8) -> dict[str, Any]:
    house = House()
    hc = HearthContext(house=house, repair_errors=variant.repair_errors, mark_span_errors=variant.mark_span_errors,
                      guard_args=variant.guard_args)
    calls: list[dict] = []
    token = tracing.call_log.set(calls)
    conv_id = f"hearth_{run_id}_{task.id}"
    started = time.perf_counter()
    with sentry_sdk.isolation_scope(), sentry_sdk.new_scope():
        sentry_sdk.new_trace()  # one trace per task
        return await _run_task_traced(task, model=model, route=route, variant=variant, run_id=run_id,
                                      client=client, max_turns=max_turns, house=house, hc=hc, calls=calls,
                                      token=token, conv_id=conv_id, started=started)


async def _run_task_traced(task, *, model, route, variant, run_id, client, max_turns, house, hc, calls,
                           token, conv_id, started) -> dict[str, Any]:
    reply, error_kind, error_msg = "", None, None
    with sentry_sdk.start_span(
        name=f"hearth.task {task.id}",
        attributes={
            "sentry.op": "hearth.task",
            "hearth.task": task.id,
            "hearth.model": model,
            "hearth.route": route or "default",
            "hearth.variant": variant.name,
            "hearth.run_id": run_id,
        },
    ) as root:
        sentry_sdk.ai.set_conversation_id(conv_id)
        sentry_sdk.set_user({"id": "bench", "username": f"{variant.name}:{route or 'default'}"})
        sentry_sdk.set_tag("hearth.route", route or "default")
        sentry_sdk.set_tag("hearth.variant", variant.name)
        agent = build_agent(model, route, require_parameters=variant.require_parameters, client=client)
        try:
            result = await Runner.run(agent, task.prompt, context=hc, max_turns=max_turns)
            reply = str(result.final_output or "")
        except MaxTurnsExceeded as e:
            error_kind, error_msg = "max_turns", str(e)
        except ModelBehaviorError as e:
            error_kind, error_msg = "model_behavior", str(e)
        except Exception as e:  # provider/HTTP errors surface here
            error_kind, error_msg = type(e).__name__, str(e)
        ok, reason = (False, f"{error_kind}: {error_msg[:200]}") if error_kind else task.check(house.state, reply)
        _decision_span(task, ok, reason)
        root.set_attribute("hearth.passed", ok)
        trace_id = root.trace_id
        root.set_attribute("hearth.reason", reason[:300])
        if not ok:
            root.status = "error"
    tracing.call_log.reset(token)
    providers = sorted({c["provider"] for c in calls if c.get("provider")})
    return {
        "run_id": run_id, "variant": variant.name, "model": model, "route": route or "default",
        "task": task.id, "passed": ok, "reason": reason, "reply": reply[:300],
        "seconds": round(time.perf_counter() - started, 2),
        "llm_calls": len(calls),
        "providers": providers,
        "input_tokens": sum(c.get("input_tokens") or 0 for c in calls),
        "output_tokens": sum(c.get("output_tokens") or 0 for c in calls),
        "reasoning_tokens": sum(c.get("reasoning_tokens") or 0 for c in calls),
        "cost": round(sum(float(c.get("cost") or 0) for c in calls), 8),
        "tool_calls": hc.stats.calls + hc.stats.failed,
        "tool_failures": hc.stats.failed,
        "tool_failure_detail": hc.stats.failures,
        "args_repaired": hc.repaired,
        "error_kind": error_kind,
        "final_state": house.state,
        "trace_id": trace_id,
        "calls": calls,
    }


async def run_matrix(model: str, routes: list[str | None], variant_name: str, *, repeats: int = 1,
                     tasks: list[Task] | None = None, concurrency: int = 4, out: Path | None = None) -> list[dict]:
    variant = VARIANTS[variant_name]
    tasks = tasks or TASKS
    out = out or Path("results/raw") / f"{variant_name}__{model.replace('/', '_')}.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    client = openrouter_client()
    sem = asyncio.Semaphore(concurrency)
    rows: list[dict] = []

    async def one(route: str | None, task: Task, rep: int) -> None:
        async with sem:
            run_id = uuid.uuid4().hex[:10]
            row = await run_task(task, model=model, route=route, variant=variant, run_id=run_id, client=client)
            row["repeat"] = rep
            rows.append(row)
            with out.open("a") as f:
                f.write(json.dumps(row) + "\n")
            mark = "PASS" if row["passed"] else "FAIL"
            print(f"{mark} {route or 'default':28} {task.id:20} {row['seconds']:6.1f}s "
                  f"calls={row['llm_calls']} toolfail={row['tool_failures']} ${row['cost']:.5f} {'' if row['passed'] else row['reason'][:90]}",
                  flush=True)

    jobs = [one(r, t, k) for k in range(repeats) for r in routes for t in tasks]
    await asyncio.gather(*jobs)
    sentry_sdk.flush(timeout=30)
    return rows
