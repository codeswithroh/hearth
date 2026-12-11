"""Sentry setup for Hearth, plus the OpenRouter facts Sentry's integrations drop.

Sentry's OpenAI integration records every OpenRouter call as
`gen_ai.provider.name = "openai"` and keeps only the model name. OpenRouter's
response also says which provider actually served the call and what it billed:

    {"provider": "Wafer", "usage": {"cost": 0.000123, ...}, "choices": [{"message": {"reasoning": "..."}}]}

`openrouter_http_client()` reads those fields off the wire, and the
`before_send_span` hook writes them onto the matching `gen_ai.chat` span:

    openrouter.provider        who served it ("Wafer", "DeepInfra", ...)
    openrouter.route           the endpoint we pinned, if any ("deepinfra/fp4")
    openrouter.cost_usd        what OpenRouter billed for this call
    gen_ai.response.id / gen_ai.response.finish_reasons
    gen_ai.cost.total_tokens   (only with real_cost=True) the billed cost, which
                               Sentry keeps instead of its own estimate
"""

from __future__ import annotations

import contextvars
import json
import os
import threading
import time
from pathlib import Path
from typing import Any

import httpx
import sentry_sdk
from sentry_sdk.integrations.openai_agents import OpenAIAgentsIntegration

# span_id -> attributes to merge when that span is sent
_pending: dict[str, dict[str, Any]] = {}
# (trace_id, tool name, raw arguments) -> attributes for that execute_tool span.
# Parallel tool calls run outside their execute_tool span's context, so
# get_current_span() can't be trusted there; match on what the span records.
_tool_pending: dict[tuple, dict[str, Any]] = {}
_lock = threading.Lock()
_real_cost = False
# HEARTH_ENRICH=0 sends spans exactly as the stock integrations produce them (for "before" views).
ENRICH = os.environ.get("HEARTH_ENRICH", "1") != "0"

# Per-task log of model calls, for the bench's own result files.
call_log: contextvars.ContextVar[list[dict] | None] = contextvars.ContextVar("hearth_call_log", default=None)


class _TeeTransport(sentry_sdk.transport.HttpTransport):
    """Send to Sentry as usual and keep a local JSONL copy of every span."""

    def __init__(self, options: dict) -> None:
        super().__init__(options)
        self._path = Path(os.environ.get("HEARTH_SPAN_LOG", "results/raw/spans.jsonl"))
        self._path.parent.mkdir(parents=True, exist_ok=True)

    def capture_envelope(self, envelope) -> None:  # type: ignore[override]
        if ENRICH:
            for item in envelope.items:
                if item.type == "span":
                    try:
                        _fix_tool_status(item)
                    except Exception:
                        pass
        try:
            with self._path.open("a") as f:
                for item in envelope.items:
                    if item.type in ("span", "transaction"):
                        f.write(item.payload.get_bytes().decode() + "\n")
        except Exception:
            pass
        if self.parsed_dsn is not None and os.environ.get("SENTRY_DSN"):
            super().capture_envelope(envelope)


_TOOL_FAILED = ("An error occurred while running the tool", "Tool call rejected")


def _fix_tool_status(item) -> None:
    """Parallel tool calls share one Sentry scope, so the Agents SDK integration's
    error hook (which marks the *current* span) can turn a sibling's span red
    instead of the failing one. The tool's own result says whether it failed."""
    payload = json.loads(item.payload.get_bytes())
    changed = False
    for span in payload.get("items", []):
        a = span.get("attributes") or {}
        if _attr_value(a.get("sentry.op")) != "gen_ai.execute_tool" or "gen_ai.tool.call.result" not in a:
            continue
        failed = str(_attr_value(a["gen_ai.tool.call.result"])).startswith(_TOOL_FAILED)
        status = "error" if failed else "ok"
        if span.get("status") != status:
            span["status"] = status
            changed = True
    if changed:
        item.payload = sentry_sdk.envelope.PayloadRef(bytes=json.dumps(payload).encode())
        item.headers.pop("length", None)


def _attr_value(v: Any) -> Any:
    return v.get("value") if isinstance(v, dict) and "value" in v else v


def _tool_key(trace_id: str | None, name: Any, raw: Any) -> tuple:
    return (trace_id, name, raw)


def _current_trace_id() -> str | None:
    span = sentry_sdk.get_current_span()
    return getattr(span, "trace_id", None) if span is not None else None


def _before_send_span(span: dict, hint: dict) -> dict:
    sid = span.get("span_id")
    with _lock:
        extra = _pending.pop(sid, None) if sid else None
        a = span.get("attributes") or {}
        if _attr_value(a.get("sentry.op")) == "gen_ai.execute_tool":
            key = _tool_key(span.get("trace_id"), _attr_value(a.get("gen_ai.tool.name")),
                            _attr_value(a.get("gen_ai.tool.call.arguments")))
            tool_extra = _tool_pending.get(key)
            if tool_extra:
                extra = {**tool_extra, **(extra or {})}
    if not extra:
        return span
    attrs = span.setdefault("attributes", {})
    as_typed = isinstance(next(iter(attrs.values()), None), dict)
    for k, v in extra.items():
        if v is None:
            continue
        if as_typed:
            t = "boolean" if isinstance(v, bool) else "integer" if isinstance(v, int) else "double" if isinstance(v, float) else "string"
            attrs[k] = {"type": t, "value": v}
        else:
            attrs[k] = v
    return span


def init_sentry(*, environment: str, release: str | None = None, real_cost: bool = False) -> None:
    """real_cost=True sends OpenRouter's billed cost as gen_ai.cost.total_tokens."""
    global _real_cost
    _real_cost = real_cost
    sentry_sdk.init(
        dsn=os.environ.get("SENTRY_DSN") or "https://public@o0.ingest.sentry.io/0",
        environment=environment,
        release=release or os.environ.get("HEARTH_RELEASE", "hearth@0.1.0"),
        traces_sample_rate=1.0,
        transport=_TeeTransport,
        data_collection={"gen_ai": {"inputs": True, "outputs": True}},
        integrations=[OpenAIAgentsIntegration()],
        before_send_span=_before_send_span,
    )


def _chat_span_ids() -> list[str]:
    """The gen_ai.chat span is the current span, or its parent when the httpx
    integration has opened an http.client span around the request."""
    span = sentry_sdk.get_current_span()
    if span is None:
        return []
    ids = [span.span_id]
    parent = getattr(span, "_parent_span_id", None)
    if parent:
        ids.append(parent)
    return ids


class _OpenRouterTransport(httpx.AsyncBaseTransport):
    def __init__(self, inner: httpx.AsyncBaseTransport) -> None:
        self._inner = inner

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        started = time.perf_counter()
        response = await self._inner.handle_async_request(request)
        if not request.url.path.endswith("/chat/completions"):
            return response
        body = await response.aread()
        elapsed = time.perf_counter() - started
        try:
            req = json.loads(request.content or b"{}")
            data = json.loads(body)
        except Exception:
            req, data = {}, {}
        _record(req, data, response.status_code, elapsed)
        # aread() already decoded the body; drop encoding/length so httpx doesn't decode twice.
        headers = [(k, v) for k, v in response.headers.multi_items()
                   if k.lower() not in ("content-encoding", "content-length", "transfer-encoding")]
        return httpx.Response(
            status_code=response.status_code,
            headers=headers,
            content=body,
            request=request,
            extensions=response.extensions,
        )

    async def aclose(self) -> None:
        await self._inner.aclose()


def _record(req: dict, data: dict, status: int, elapsed: float) -> None:
    usage = data.get("usage") or {}
    choice = (data.get("choices") or [{}])[0]
    msg = choice.get("message") or {}
    order = ((req.get("provider") or {}).get("order") or [None])[0]
    err = data.get("error") or {}
    entry = {
        "provider": data.get("provider") or (err.get("metadata") or {}).get("provider_name"),
        "route": order,
        "status": status,
        "error": err.get("message"),
        "seconds": round(elapsed, 3),
        "id": data.get("id"),
        "finish_reason": choice.get("finish_reason"),
        "native_finish_reason": choice.get("native_finish_reason"),
        "input_tokens": usage.get("prompt_tokens"),
        "output_tokens": usage.get("completion_tokens"),
        "reasoning_tokens": (usage.get("completion_tokens_details") or {}).get("reasoning_tokens"),
        "cached_tokens": (usage.get("prompt_tokens_details") or {}).get("cached_tokens"),
        "cost": usage.get("cost"),
        "tool_calls": [
            {"name": (tc.get("function") or {}).get("name"), "arguments": (tc.get("function") or {}).get("arguments")}
            for tc in (msg.get("tool_calls") or [])
        ],
        "reasoning_chars": len(msg.get("reasoning") or ""),
    }
    log = call_log.get()
    if log is not None:
        log.append(entry)

    attrs: dict[str, Any] = {
        "openrouter.provider": entry["provider"],
        "openrouter.route": order or "default",
        "openrouter.cost_usd": float(entry["cost"]) if entry["cost"] is not None else None,
        "gen_ai.response.id": entry["id"],
        "gen_ai.response.finish_reasons": json.dumps([entry["finish_reason"]]) if entry["finish_reason"] else None,
    }
    if _real_cost and entry["cost"] is not None:
        attrs["gen_ai.cost.total_tokens"] = float(entry["cost"])
    if msg.get("reasoning"):
        attrs["gen_ai.output.messages"] = json.dumps(
            [{"role": "assistant", "parts": [{"type": "reasoning", "content": msg["reasoning"][:4000]}]
              + ([{"type": "text", "content": msg["content"]}] if msg.get("content") else [])
              + [{"type": "tool_call", "name": e["name"], "arguments": e["arguments"]} for e in entry["tool_calls"]]}]
        )
    if not ENRICH:
        return
    trace_id = _current_trace_id()
    with _lock:
        for sid in _chat_span_ids():
            _pending[sid] = attrs
        for tc in entry["tool_calls"]:
            key = _tool_key(trace_id, tc["name"], tc["arguments"])
            _tool_pending.setdefault(key, {}).update(
                {"openrouter.provider": entry["provider"] or "unknown", "openrouter.route": order or "default"})


def openrouter_http_client(timeout: float = 90.0) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=_OpenRouterTransport(httpx.AsyncHTTPTransport(retries=0)),
        timeout=httpx.Timeout(timeout, connect=10.0),
    )


def mark_tool_failed(tool_name: str | None, raw: str | None, kind: str, message: str) -> None:
    if not ENRICH:
        return
    with _lock:
        _tool_pending.setdefault(_tool_key(_current_trace_id(), tool_name, raw), {}).update(
            {"error.type": kind, "hearth.tool_error": message[:500]})


def mark_current_tool_span_failed(kind: str, message: str) -> None:
    """Sentry's Agents SDK integration only marks a tool span as failed when the
    tool's return value starts with the SDK's default error text. A custom
    failure_error_function (the usual way to let a model repair its own call)
    therefore leaves the span green. Mark it explicitly instead."""
    span = sentry_sdk.get_current_span()
    if span is None:
        return
    try:
        span.status = "error"
        span.set_attribute("error.type", kind)
        span.set_attribute("hearth.tool_error", message[:500])
    except Exception:
        pass


def note_argument_repair(tool_name: str, fixes: list[str], raw: str) -> None:
    """Keep the provider bug visible in Sentry even though the call now succeeds."""
    if not ENRICH:
        return
    with _lock:
        _tool_pending.setdefault(_tool_key(_current_trace_id(), tool_name, raw), {}).update(
            {"hearth.args_repaired": ",".join(fixes), "hearth.args_raw": raw[:500]})


