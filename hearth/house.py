"""A small simulated house. Deterministic, in memory, one fresh copy per task.

The tool surface is modeled on the shape of Home Assistant's Assist intents
(area or device targets, enums for domains and colors, bounded numbers), so the
JSON schemas the model sees are the kind a real home agent sends.
"""

from __future__ import annotations

import copy
from typing import Literal

Area = Literal[
    "living_room", "kitchen", "bedroom", "office", "hallway", "garage", "patio"
]
LightName = Literal[
    "living_room_ceiling",
    "living_room_floor_lamp",
    "kitchen_ceiling",
    "kitchen_under_cabinet",
    "bedroom_ceiling",
    "bedside_lamp",
    "office_desk_lamp",
    "hallway_ceiling",
    "garage_ceiling",
    "patio_string_lights",
]
Color = Literal["warm_white", "daylight", "red", "orange", "yellow", "green", "blue", "purple", "pink"]
ClimateArea = Literal["living_room", "bedroom", "office"]
HvacMode = Literal["off", "heat", "cool", "auto", "eco"]
LockName = Literal["front_door", "back_door", "garage_side_door"]
CoverName = Literal["garage_door", "living_room_blinds", "bedroom_blinds"]
ListName = Literal["shopping", "todo"]

FLOORS = {
    "downstairs": ["living_room", "kitchen", "hallway", "garage"],
    "upstairs": ["bedroom", "office"],
    "outside": ["patio"],
}

LIGHT_AREA = {
    "living_room_ceiling": "living_room",
    "living_room_floor_lamp": "living_room",
    "kitchen_ceiling": "kitchen",
    "kitchen_under_cabinet": "kitchen",
    "bedroom_ceiling": "bedroom",
    "bedside_lamp": "bedroom",
    "office_desk_lamp": "office",
    "hallway_ceiling": "hallway",
    "garage_ceiling": "garage",
    "patio_string_lights": "patio",
}

INITIAL_STATE: dict = {
    "lights": {
        "living_room_ceiling": {"on": True, "brightness": 80, "color": "warm_white"},
        "living_room_floor_lamp": {"on": False, "brightness": 50, "color": "warm_white"},
        "kitchen_ceiling": {"on": True, "brightness": 100, "color": "daylight"},
        "kitchen_under_cabinet": {"on": False, "brightness": 70, "color": "warm_white"},
        "bedroom_ceiling": {"on": False, "brightness": 60, "color": "warm_white"},
        "bedside_lamp": {"on": False, "brightness": 40, "color": "warm_white"},
        "office_desk_lamp": {"on": True, "brightness": 60, "color": "daylight"},
        "hallway_ceiling": {"on": True, "brightness": 50, "color": "warm_white"},
        "garage_ceiling": {"on": False, "brightness": 100, "color": "daylight"},
        "patio_string_lights": {"on": True, "brightness": 70, "color": "warm_white"},
    },
    "climate": {
        "living_room": {"temperature_c": 20.0, "mode": "heat"},
        "bedroom": {"temperature_c": 19.0, "mode": "heat"},
        "office": {"temperature_c": 21.0, "mode": "auto"},
    },
    "locks": {"front_door": True, "back_door": False, "garage_side_door": True},
    "covers": {"garage_door": 100, "living_room_blinds": 100, "bedroom_blinds": 0},
    "lists": {"shopping": ["bread"], "todo": []},
    "timers": [],
}


class House:
    def __init__(self) -> None:
        self.state = copy.deepcopy(INITIAL_STATE)
        self.calls: list[dict] = []  # every tool call that reached the house

    # ---- read -----------------------------------------------------------
    def get_state(self, area: str | None, domain: str | None) -> dict:
        areas = [area] if area else list(FLOORS["downstairs"] + FLOORS["upstairs"] + FLOORS["outside"])
        out: dict = {"floors": FLOORS}
        if domain in (None, "light"):
            out["lights"] = {
                n: {**v, "area": LIGHT_AREA[n]}
                for n, v in self.state["lights"].items()
                if LIGHT_AREA[n] in areas
            }
        if domain in (None, "climate"):
            out["climate"] = {a: v for a, v in self.state["climate"].items() if a in areas}
        if domain in (None, "lock") and not area:
            out["locks"] = {n: ("locked" if v else "unlocked") for n, v in self.state["locks"].items()}
        if domain in (None, "cover") and not area:
            out["covers"] = {n: {"position": p, "state": "open" if p > 0 else "closed"} for n, p in self.state["covers"].items()}
        if domain is None and not area:
            out["lists"] = self.state["lists"]
            out["timers"] = self.state["timers"]
        return out

    # ---- write ----------------------------------------------------------
    def set_light(self, names: list[str], on: bool, brightness: int | None, color: str | None) -> dict:
        changed = []
        for n in names:
            light = self.state["lights"][n]
            light["on"] = on
            if brightness is not None:
                light["brightness"] = brightness
            if color is not None:
                light["color"] = color
            changed.append(n)
        return {"changed": changed, "lights": {n: self.state["lights"][n] for n in changed}}

    def set_climate(self, area: str, temperature_c: float | None, mode: str | None) -> dict:
        c = self.state["climate"][area]
        if temperature_c is not None:
            c["temperature_c"] = round(float(temperature_c), 1)
        if mode is not None:
            c["mode"] = mode
        return {area: c}

    def set_lock(self, name: str, locked: bool) -> dict:
        self.state["locks"][name] = locked
        return {name: "locked" if locked else "unlocked"}

    def set_cover(self, name: str, position: int) -> dict:
        self.state["covers"][name] = position
        return {name: {"position": position, "state": "open" if position > 0 else "closed"}}

    def add_to_list(self, list_name: str, items: list[str]) -> dict:
        self.state["lists"][list_name].extend(items)
        return {list_name: self.state["lists"][list_name]}

    def start_timer(self, name: str, minutes: int) -> dict:
        t = {"name": name, "minutes": minutes}
        self.state["timers"].append(t)
        return {"started": t}


def lights_in(area: str) -> list[str]:
    return [n for n, a in LIGHT_AREA.items() if a == area]
