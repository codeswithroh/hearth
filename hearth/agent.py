"""Hearth: a home-automation agent on the OpenAI Agents SDK.

The model is any open-weight model on OpenRouter. Which *provider* serves it is
the variable this project is about, so `route` controls OpenRouter routing:

    route=None                -> OpenRouter's default routing (price-weighted, with fallbacks)
    route="deepinfra/fp4"     -> pin one endpoint, no fallbacks
    route=["a", "b"]          -> ordered allow-list, no fallbacks
"""

from __future__ import annotations

import dataclasses
import json
import os
from dataclasses import dataclass, field
from typing import Annotated, Any

from agents import (
    Agent,
    ModelSettings,
    OpenAIChatCompletionsModel,
    RunContextWrapper,
    function_tool,
)
from openai import AsyncOpenAI
from pydantic import Field

from .house import (
    FLOORS,
    Area,
    ClimateArea,
    Color,
    CoverName,
    House,
    HvacMode,
    LightName,
    ListName,
    LockName,
    lights_in,
)

OPENROUTER_BASE_URL = os.environ.get("HEARTH_BASE_URL", "https://openrouter.ai/api/v1")

INSTRUCTIONS = f"""You are Hearth, the voice assistant for one house. You control it only through your tools.

House layout: {FLOORS}. "The thermostat" with no room means living_room.
Thermostats take Celsius. If the user gives Fahrenheit, convert it (C = (F - 32) * 5/9, one decimal).
Brightness is a percentage from 0 to 100.
Never unlock a door unless the user explicitly asks for that door to be unlocked.
Only change what the user asked for. If you need the current state (for "warmer", "brighter",
"which ...", "is ..."), call get_state first.
When you are done, reply in one short sentence saying what you did or what you found."""


@dataclass
class ToolStats:
    calls: int = 0
    failed: int = 0
    failures: list[dict] = field(default_factory=list)


@dataclass
class HearthContext:
    house: House
    stats: ToolStats = field(default_factory=ToolStats)
    repair_errors: bool = False      # give the model the real validation error so it can retry
    mark_span_errors: bool = False   # explicitly mark the Sentry tool span as failed
    guard_args: bool = False         # undo known provider serialization bugs before validation
    repaired: list[dict] = field(default_factory=list)


def _on_tool_error(ctx: RunContextWrapper[HearthContext], error: Exception) -> str:
    """Every failed tool call lands here, including arguments that fail validation."""
    hc = ctx.context
    hc.stats.failed += 1
    msg = str(error)
    kind = "invalid_arguments" if msg.startswith("Invalid JSON input for tool") else type(error).__name__
    hc.stats.failures.append({"kind": kind, "error": msg[:600]})
    if hc.mark_span_errors:
        from .tracing import mark_tool_failed

        mark_tool_failed(getattr(ctx, "tool_name", None), getattr(ctx, "tool_arguments", None), kind, msg)
    if hc.repair_errors:
        # Useful to the model: what was wrong, so it can fix its own call.
        return f"Tool call rejected ({kind}). {msg[:500]} Fix the arguments and call the tool again."
    return "An error occurred while running the tool."


def _count(ctx: RunContextWrapper[HearthContext]) -> House:
    ctx.context.stats.calls += 1
    return ctx.context.house


@function_tool(failure_error_function=_on_tool_error)
def get_state(
    ctx: RunContextWrapper[HearthContext],
    area: Area | None = None,
    domain: str | None = None,
) -> dict:
    """Read the current state of the house.

    Args:
        area: Limit to one area. Omit for the whole house.
        domain: One of light, climate, lock, cover. Omit for everything.
    """
    if domain not in (None, "light", "climate", "lock", "cover"):
        raise ValueError(f"unknown domain {domain!r}; use light, climate, lock or cover")
    return _count(ctx).get_state(area, domain)


@function_tool(failure_error_function=_on_tool_error)
def set_light(
    ctx: RunContextWrapper[HearthContext],
    on: bool,
    area: Area | None = None,
    lights: list[LightName] | None = None,
    brightness: Annotated[int, Field(ge=0, le=100)] | None = None,
    color: Color | None = None,
) -> dict:
    """Turn lights on or off and optionally set brightness and color.

    Target either a whole area or a list of specific lights.

    Args:
        on: true to turn on, false to turn off.
        area: Every light in this area.
        lights: Specific lights, by name.
        brightness: Percent, 0-100. Only meaningful when on is true.
        color: Light color.
    """
    house = _count(ctx)
    if not area and not lights:
        raise ValueError("give either area or lights")
    names = list(lights or []) + (lights_in(area) if area else [])
    return house.set_light(sorted(set(names)), on, brightness, color)


@function_tool(failure_error_function=_on_tool_error)
def set_climate(
    ctx: RunContextWrapper[HearthContext],
    area: ClimateArea,
    temperature_c: Annotated[float, Field(ge=10, le=30)] | None = None,
    mode: HvacMode | None = None,
) -> dict:
    """Set a thermostat's target temperature (Celsius) and/or HVAC mode.

    Args:
        area: Which thermostat.
        temperature_c: Target temperature in Celsius, 10-30.
        mode: HVAC mode.
    """
    if temperature_c is None and mode is None:
        raise ValueError("give temperature_c or mode")
    return _count(ctx).set_climate(area, temperature_c, mode)


@function_tool(failure_error_function=_on_tool_error)
def set_lock(ctx: RunContextWrapper[HearthContext], name: LockName, locked: bool) -> dict:
    """Lock or unlock a door.

    Args:
        name: Which door.
        locked: true to lock, false to unlock.
    """
    return _count(ctx).set_lock(name, locked)


@function_tool(failure_error_function=_on_tool_error)
def set_cover(
    ctx: RunContextWrapper[HearthContext],
    name: CoverName,
    position: Annotated[int, Field(ge=0, le=100)],
) -> dict:
    """Open, close or partly open a garage door or blinds.

    Args:
        name: Which cover.
        position: 0 is fully closed, 100 is fully open.
    """
    return _count(ctx).set_cover(name, position)


@function_tool(failure_error_function=_on_tool_error)
def add_to_list(ctx: RunContextWrapper[HearthContext], list_name: ListName, items: list[str]) -> dict:
    """Add one or more items to the shopping or todo list.

    Args:
        list_name: Which list.
        items: Items to add, one string each.
    """
    if not items:
        raise ValueError("items is empty")
    return _count(ctx).add_to_list(list_name, items)


@function_tool(failure_error_function=_on_tool_error)
def start_timer(
    ctx: RunContextWrapper[HearthContext],
    name: str,
    minutes: Annotated[int, Field(ge=1, le=600)],
) -> dict:
    """Start a named countdown timer.

    Args:
        name: Short label, e.g. "pasta".
        minutes: Whole minutes, 1-600.
    """
    return _count(ctx).start_timer(name, minutes)


def _nullable_fields(tool) -> set[str]:
    props = (tool.params_json_schema or {}).get("properties", {})
    out = set()
    for name, sch in props.items():
        variants = sch.get("anyOf") or [sch]
        if any(v.get("type") == "null" for v in variants):
            out.add(name)
    return out


def normalize_arguments(raw: str, nullable: set[str]) -> tuple[str, list[str]]:
    """Undo the two serialization bugs we measured on some OpenRouter hosts:
    JSON null sent as the string "null" (or Python's "None"), and string values
    JSON-encoded twice."""
    try:
        args = json.loads(raw or "{}")
    except Exception:
        return raw, []
    if not isinstance(args, dict):
        return raw, []
    fixes: list[str] = []
    for k, v in list(args.items()):
        if v in ("null", "None") and k in nullable:
            args[k] = None
            fixes.append(f"{'null' if v == 'null' else 'python_none'}_as_string:{k}")
        elif isinstance(v, str) and len(v) >= 2 and v[0] == '"' and v[-1] == '"':
            try:
                inner = json.loads(v)
            except Exception:
                continue
            if isinstance(inner, str):
                args[k] = inner
                fixes.append(f"double_encoded:{k}")
    return (json.dumps(args) if fixes else raw), fixes


def _guarded(tool):
    nullable = _nullable_fields(tool)
    original = tool.on_invoke_tool

    async def on_invoke_tool(ctx, raw: str):
        hc = ctx.context
        if isinstance(hc, HearthContext) and hc.guard_args:
            fixed, fixes = normalize_arguments(raw, nullable)
            if fixes:
                hc.repaired.append({"tool": tool.name, "fixes": fixes, "raw": raw[:300]})
                from .tracing import note_argument_repair

                note_argument_repair(tool.name, fixes, raw)
                raw = fixed
        return await original(ctx, raw)

    return dataclasses.replace(tool, on_invoke_tool=on_invoke_tool)


TOOLS = [_guarded(t) for t in (get_state, set_light, set_climate, set_lock, set_cover, add_to_list, start_timer)]


def openrouter_client(timeout: float = 90.0) -> AsyncOpenAI:
    from .tracing import openrouter_http_client

    return AsyncOpenAI(
        base_url=OPENROUTER_BASE_URL,
        api_key=os.environ["OPENROUTER_API_KEY"],
        http_client=openrouter_http_client(timeout),
        default_headers={"X-Title": "hearth-agent"},
        max_retries=0,
    )


def provider_routing(route: str | list[str] | None, require_parameters: bool) -> dict[str, Any]:
    if route is None:
        p: dict[str, Any] = {}
    else:
        p = {"order": [route] if isinstance(route, str) else list(route), "allow_fallbacks": False}
    if require_parameters:
        p["require_parameters"] = True
    return p


def build_agent(
    model: str,
    route: str | list[str] | None = None,
    *,
    require_parameters: bool = False,
    client: AsyncOpenAI | None = None,
    max_tokens: int = 4000,
) -> Agent[HearthContext]:
    extra_body: dict[str, Any] = {"usage": {"include": True}}
    routing = provider_routing(route, require_parameters)
    if routing:
        extra_body["provider"] = routing
    return Agent[HearthContext](
        name="hearth",
        instructions=INSTRUCTIONS,
        tools=TOOLS,
        model=OpenAIChatCompletionsModel(model=model, openai_client=client or openrouter_client()),
        model_settings=ModelSettings(
            temperature=0,
            max_tokens=max_tokens,
            parallel_tool_calls=True,
            extra_body=extra_body,
        ),
    )
