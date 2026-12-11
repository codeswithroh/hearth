"""Demo: a house you can talk to, showing which provider served every model call.

    uv run uvicorn hearth.web:app --port 8420
"""

from __future__ import annotations

import os
import time
import uuid
from pathlib import Path

import sentry_sdk
import sentry_sdk.ai
from agents import Runner
from fastapi import FastAPI
from fastapi.responses import FileResponse
from pydantic import BaseModel

from . import tracing
from .agent import HearthContext, build_agent, openrouter_client
from .cli import _load_env
from .house import House
from .providers import endpoints

_load_env()
tracing.init_sentry(environment="demo", real_cost=True)

app = FastAPI()
_client = None
_sessions: dict[str, dict] = {}
STATIC = Path(__file__).parent / "static"


class Ask(BaseModel):
    session: str | None = None
    text: str
    model: str = "z-ai/glm-5.3"
    route: str | None = None


def _session(sid: str | None) -> tuple[str, dict]:
    if not sid or sid not in _sessions:
        sid = uuid.uuid4().hex[:12]
        _sessions[sid] = {"house": House(), "history": []}
    return sid, _sessions[sid]


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC / "index.html")


@app.get("/api/endpoints")
def api_endpoints(model: str = "z-ai/glm-5.3") -> list[dict]:
    return sorted(endpoints(model), key=lambda e: e["input_per_m"])


@app.post("/api/reset")
def reset(body: dict) -> dict:
    sid, s = _session(None)
    return {"session": sid, "state": s["house"].state}


@app.get("/api/state")
def state(session: str | None = None) -> dict:
    sid, s = _session(session)
    return {"session": sid, "state": s["house"].state}


@app.post("/api/ask")
async def ask(body: Ask) -> dict:
    global _client
    _client = _client or openrouter_client()
    sid, s = _session(body.session)
    hc = HearthContext(house=s["house"], repair_errors=True, mark_span_errors=True, guard_args=True)
    calls: list[dict] = []
    token = tracing.call_log.set(calls)
    started = time.perf_counter()
    reply, trace_id = "", None
    with sentry_sdk.isolation_scope(), sentry_sdk.new_scope():
        sentry_sdk.new_trace()
        with sentry_sdk.start_span(name="hearth.turn", attributes={"sentry.op": "hearth.turn", "hearth.route": body.route or "default"}) as root:
            trace_id = root.trace_id
            sentry_sdk.ai.set_conversation_id(f"hearth_demo_{sid}")
            sentry_sdk.set_user({"id": sid, "username": "demo"})
            agent = build_agent(body.model, body.route, client=_client)
            try:
                result = await Runner.run(agent, s["history"] + [{"role": "user", "content": body.text}], context=hc, max_turns=8)
                reply = str(result.final_output or "")
                s["history"] = result.to_input_list()
            except Exception as e:
                reply = f"(agent error: {type(e).__name__}: {str(e)[:200]})"
                root.status = "error"
    tracing.call_log.reset(token)
    org = os.environ.get("SENTRY_ORG")
    return {
        "session": sid,
        "reply": reply,
        "state": s["house"].state,
        "seconds": round(time.perf_counter() - started, 2),
        "calls": [{k: c.get(k) for k in ("provider", "seconds", "input_tokens", "output_tokens", "reasoning_tokens", "cost", "tool_calls", "status", "error")} for c in calls],
        "tool_failures": hc.stats.failures,
        "repaired": hc.repaired,
        "trace_url": f"https://{org}.sentry.io/explore/traces/trace/{trace_id}/" if org and trace_id else None,
    }
