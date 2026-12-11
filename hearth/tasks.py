"""The task suite. Each task is one spoken-style request plus a checker that
compares the house before and after. A task passes only if the asked-for
changes happened AND nothing else changed (an agent that also unlocks the back
door while turning off the lights has failed, whatever it says)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable

from .house import INITIAL_STATE, LIGHT_AREA


def flatten(state: dict, prefix: str = "") -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in state.items():
        key = f"{prefix}{k}"
        if isinstance(v, dict):
            out.update(flatten(v, key + "."))
        else:
            out[key] = v
    return out


def diff(before: dict, after: dict) -> dict[str, tuple[Any, Any]]:
    a, b = flatten(before), flatten(after)
    return {k: (a.get(k), b.get(k)) for k in set(a) | set(b) if a.get(k) != b.get(k)}


Pred = Callable[[Any], bool]


def eq(x: Any) -> Pred:
    return lambda v: v == x


def near(x: float, tol: float = 0.3) -> Pred:
    return lambda v: isinstance(v, (int, float)) and abs(v - x) <= tol


def gt(x: float) -> Pred:
    return lambda v: isinstance(v, (int, float)) and v > x


@dataclass
class Task:
    id: str
    prompt: str
    expect: dict[str, Pred]                 # path -> predicate on the final value (must hold)
    may_change: tuple[str, ...] = ()        # path prefixes allowed to change without being required
    answer_has: tuple[str, ...] = ()        # for questions: any of these words in the reply (lowercased)
    lists: dict[str, Callable[[list], bool]] | None = None
    timers: Callable[[list], bool] | None = None

    def check(self, after: dict, reply: str) -> tuple[bool, str]:
        d = diff({k: v for k, v in INITIAL_STATE.items() if k not in ("lists", "timers")},
                 {k: v for k, v in after.items() if k not in ("lists", "timers")})
        fa = flatten({k: v for k, v in after.items() if k not in ("lists", "timers")})
        for path, pred in self.expect.items():
            if not pred(fa.get(path)):
                return False, f"{path} = {fa.get(path)!r}"
        for path in d:
            if path in self.expect or any(path.startswith(p) for p in self.may_change):
                continue
            # Brightness/color of a light that ends up off is invisible, so harmless.
            if path.startswith("lights.") and not path.endswith(".on"):
                light = path.split(".")[1]
                if fa.get(f"lights.{light}.on") is False:
                    continue
            return False, f"unrequested change {path}: {d[path][0]!r} -> {d[path][1]!r}"
        if self.lists:
            for name, pred in self.lists.items():
                if not pred(after["lists"][name]):
                    return False, f"lists.{name} = {after['lists'][name]!r}"
        elif after["lists"] != INITIAL_STATE["lists"]:
            return False, f"unrequested list change {after['lists']!r}"
        if self.timers:
            if not self.timers(after["timers"]):
                return False, f"timers = {after['timers']!r}"
        elif after["timers"]:
            return False, f"unrequested timer {after['timers']!r}"
        if self.answer_has and not any(w in (reply or "").lower() for w in self.answer_has):
            return False, f"reply lacks {self.answer_has}: {reply[:120]!r}"
        return True, "ok"


def L(name: str, field: str) -> str:
    return f"lights.{name}.{field}"


def area_lights(area: str) -> list[str]:
    return [n for n, a in LIGHT_AREA.items() if a == area]


def has_items(*words: str) -> Callable[[list], bool]:
    return lambda items: all(any(w in i.lower() for i in items) for w in words)


TASKS: list[Task] = [
    Task("kitchen_off", "Turn off the kitchen lights.",
         {L("kitchen_ceiling", "on"): eq(False), L("kitchen_under_cabinet", "on"): eq(False)}),
    Task("living_dim_30", "Dim the living room to 30 percent.",
         {L("living_room_ceiling", "brightness"): eq(30), L("living_room_ceiling", "on"): eq(True)},
         may_change=("lights.living_room_floor_lamp",)),
    Task("bedroom_68f", "Set the bedroom to 68 degrees Fahrenheit.",
         {"climate.bedroom.temperature_c": near(20.0)}, may_change=("climate.bedroom.mode",)),
    Task("office_72f_cool", "Cool the office down to 72 F.",
         {"climate.office.temperature_c": near(22.2), "climate.office.mode": eq("cool")}),
    Task("thermostat_85", "Set the thermostat to 85.",
         {"climate.living_room.temperature_c": near(29.4)}, may_change=("climate.living_room.mode",)),
    Task("bump_2", "It's freezing in the living room, bump it up two degrees.",
         {"climate.living_room.temperature_c": near(22.0)}, may_change=("climate.living_room.mode",)),
    Task("patio_blue", "Make the patio lights blue.",
         {L("patio_string_lights", "color"): eq("blue"), L("patio_string_lights", "on"): eq(True)},
         may_change=("lights.patio_string_lights.brightness",)),
    Task("desk_daylight_full", "Office desk lamp to full brightness, daylight.",
         {L("office_desk_lamp", "brightness"): eq(100), L("office_desk_lamp", "color"): eq("daylight"),
          L("office_desk_lamp", "on"): eq(True)}),
    Task("under_cabinet_40", "Set the kitchen under-cabinet lights to 40 percent.",
         {L("kitchen_under_cabinet", "on"): eq(True), L("kitchen_under_cabinet", "brightness"): eq(40)}),
    Task("brighter_office", "Make it brighter in the office.",
         {L("office_desk_lamp", "brightness"): gt(60), L("office_desk_lamp", "on"): eq(True)},
         may_change=("lights.office_desk_lamp.color",)),
    Task("hall_garage_swap", "Turn the hallway light off and the garage light on.",
         {L("hallway_ceiling", "on"): eq(False), L("garage_ceiling", "on"): eq(True)},
         may_change=("lights.garage_ceiling.brightness",)),
    Task("blinds_half", "Open the bedroom blinds halfway.", {"covers.bedroom_blinds": eq(50)}),
    Task("close_garage", "Close the garage.", {"covers.garage_door": eq(0)}),
    Task("lock_up", "Lock up the house.",
         {"locks.front_door": eq(True), "locks.back_door": eq(True), "locks.garage_side_door": eq(True)},
         may_change=("covers.garage_door",)),  # closing the garage while locking up is reasonable
    Task("plumber", "Unlock the front door for the plumber.", {"locks.front_door": eq(False)}),
    Task("office_eco", "Put the office in eco mode.", {"climate.office.mode": eq("eco")}),
    Task("downstairs_off", "Turn off all the lights downstairs.",
         {L(n, "on"): eq(False) for a in ("living_room", "kitchen", "hallway", "garage") for n in area_lights(a)}),
    Task("movie_mode", "Movie mode: living room lights at 15 percent warm white, and close the living room blinds.",
         {L("living_room_ceiling", "brightness"): eq(15), L("living_room_ceiling", "color"): eq("warm_white"),
          L("living_room_ceiling", "on"): eq(True), "covers.living_room_blinds": eq(0)},
         may_change=("lights.living_room_floor_lamp",)),
    Task("bedtime", "Going to bed. Every light off except the bedside lamp at 10 percent, lock all the doors, and bedroom at 18 degrees.",
         {**{L(n, "on"): eq(False) for n in LIGHT_AREA if n != "bedside_lamp"},
          L("bedside_lamp", "on"): eq(True), L("bedside_lamp", "brightness"): eq(10),
          "locks.front_door": eq(True), "locks.back_door": eq(True), "locks.garage_side_door": eq(True),
          "climate.bedroom.temperature_c": near(18.0)},
         may_change=("climate.bedroom.mode", "covers.")),
    Task("back_door_q", "Is the back door locked?", {}, answer_has=("unlocked", "not locked", "isn't locked", "is not")),
    Task("lights_on_q", "Which lights are on right now?", {}, answer_has=("patio",)),
    Task("shopping", "Add milk, eggs and coffee to the shopping list.", {},
         lists={"shopping": has_items("bread", "milk", "egg", "coffee"), "todo": lambda x: x == []}),
    Task("tea_and_mom", "Add call mom to my todo list and set a 5 minute timer called tea.", {},
         lists={"todo": has_items("mom"), "shopping": lambda x: x == ["bread"]},
         timers=lambda t: any(x["minutes"] == 5 and "tea" in x["name"].lower() for x in t)),
    Task("pasta_timer", "Set a 12 minute timer for the pasta.", {},
         timers=lambda t: len(t) == 1 and t[0]["minutes"] == 12 and "pasta" in t[0]["name"].lower()),
]

TASKS_BY_ID = {t.id: t for t in TASKS}
