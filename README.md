# Hearth: same weights, different agent

Hearth is a home-automation agent (lights, thermostats, locks, blinds, lists, timers) built on the
[OpenAI Agents SDK](https://github.com/openai/openai-agents-python). It runs open-weight models through
[OpenRouter](https://openrouter.ai) and is traced with [Sentry Agent Tracing](https://docs.sentry.io/product/agents/).

This repo is also the experiment behind my Sentry Agent Tracing Challenge entry: **provider roulette**. OpenRouter
serves one model name from many hosts (50 endpoints for `z-ai/glm-5.3`, fp4 to fp8, 30× price spread). Hearth runs
the same 24 tasks with the same model, prompt, tools and temperature, pinned to one host at a time. Sentry shows
what changes.

## Run it

```bash
uv sync
cp .env.example .env            # OPENROUTER_API_KEY, SENTRY_DSN, optional SENTRY_ORG
uv run hearth providers z-ai/glm-5.3                       # who serves the model, quantization, price
uv run hearth ask "Set the thermostat to 85."               # one traced request
uv run hearth bench --model z-ai/glm-5.3 --variant as-shipped --routes spread:8
uv run python -m hearth.report results/raw/as-shipped__z-ai_glm-5.3.jsonl
uv run uvicorn hearth.web:app --port 8420                   # the demo house
```

**No API key?** Open [hearth-explorer.vercel.app](https://hearth-explorer.vercel.app), or serve it locally with
`python3 -m http.server -d explorer 8787`. The front page tells the story; the [dashboard](https://hearth-explorer.vercel.app/explorer)
replays all 312 traced tasks (reasoning, raw tool arguments, checker verdict). It also works on your own agent:

- **Argument checker.** Paste tool arguments and an optional JSON schema. It finds the damage hosts do and repairs what is safe to repair.
- **Routing builder.** Set limits for broken calls, price and speed. It writes the OpenRouter `provider` rule.
- **Import.** Drop a JSON or JSONL file of tool calls, or saved chat completions, and every page works on your runs. The file never leaves your browser.

Rebuild its data from `results/` with `uv run python -m hearth.explorer_data`.

Without `SENTRY_DSN` everything still runs; spans are written to `results/raw/spans.jsonl` instead.

## What's where

| File | What it does |
| --- | --- |
| `explorer/` | The static site: `index.html` is the front page, `explorer.html` is the dashboard. No build step |
| `hearth/explorer_data.py` | Writes the site's data (`explorer/explorer-data.js`, `explorer/landing-data.js`) from results and span logs |
| `hearth/house.py` | The simulated house: deterministic state, one fresh copy per task |
| `hearth/agent.py` | The agent: 7 tools, instructions, OpenRouter routing (`provider.order`, `require_parameters`) |
| `hearth/tracing.py` | Sentry init, plus the OpenRouter fields Sentry's OpenAI integration drops: serving provider, billed cost, response id, finish reason, reasoning |
| `hearth/tasks.py` | 24 tasks, each checked against the final house state: the requested changes and nothing else |
| `hearth/bench.py` | Runs the matrix; one Sentry trace and conversation per task; the checker's verdict as a `gen_ai.decide` span |
| `hearth/rescore.py` | Re-checks finished runs offline by replaying recorded tool calls |
| `hearth/report.py` | Builds the tables in the write-up from `results/raw/*.jsonl` |
| `hearth/web.py` | Demo UI: talk to the house, see which host served every model call |

## Span map

```text
hearth.task {task}                    one task = one trace = one Sentry conversation
└─ invoke_agent hearth                (Sentry OpenAI Agents integration)
   ├─ chat z-ai/glm-5.3               + openrouter.provider, openrouter.route, openrouter.cost_usd,
   │                                    gen_ai.response.id, gen_ai.response.finish_reasons,
   │                                    gen_ai.cost.total_tokens (billed cost, "fixed" variant),
   │                                    reasoning part in gen_ai.output.messages
   ├─ execute_tool set_light          failed calls: status error, error.type=invalid_arguments
   └─ ...
decide hearth/state-checker           did the house end up exactly as asked?
```

MIT licensed. The front page uses [Lenis](https://github.com/darkroomengineering/lenis) (MIT) for smooth scrolling.
