---
title: "The model wrote \"cool\" eight times. Its host sent null eight times. Tracing one open model across 22 hosts with Sentry"
published: false
tags: devchallenge, sentrychallenge, ai, opensource
cover_image: https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/00-cover.png
---

*This is a submission for the [Sentry Agent Tracing Challenge](https://dev.to/challenges/sentry-2026-12-02)*

I asked my home agent to "cool the office down to 72 F". Sentry recorded what happened next:

```text
thinking   Set the office thermostat to cool mode at 22.2°C.
set_climate {"area": "office", "temperature_c": 22.2, "mode": null}
thinking   Hmm, I made the same call again. I should have set mode to "cool".
set_climate {"area": "office", "temperature_c": 22.2, "mode": null}
...
thinking   I keep making the same mistake. The mode parameter needs to be "cool", not null.
set_climate {"area": "office", "temperature_c": 22.2, "mode": null}
decide     task_done: No   (max turns)
```

Eight times the model reasoned its way to `"cool"`, and eight times the tool call that came back said `null`. The model was GLM-5.3. The company serving it that time was Decart, one of 50 endpoints OpenRouter routes that model name to. On twelve other hosts, Cloudflare and Wafer among them, the same weights, prompt, tools and `temperature=0` never did this.

Then I found the host that broke the most tool calls: **Z.AI, the company that makes GLM-5.3.** 45% of its tool calls failed validation, against 0% on Cloudflare.

Out of the box, Sentry couldn't show any of this. Every one of those spans said `chat z-ai/glm-5.3`, provider `openai`. This post is how I made the host visible in Sentry, what showed up once I could see it, and two gaps in Sentry's own Python SDK that I hit along the way.

| | |
| --- | --- |
| **Agent** | Hearth, a home-automation agent. OpenAI Agents SDK, 7 tools, 24 spoken tasks |
| **Models** | GLM-5.3, Qwen3.8-27B, DeepSeek-V4.1-Flash (open weights, via OpenRouter) |
| **Measured** | 1,560 tasks, 3,550 model calls, 39 model-and-host pairs. The last 696 went straight into Sentry |
| **Found** | 5 hosts that break tool calls, in 5 different ways. Sentry's cost estimate off by 0.5× to 4.2× per host |
| **Sentry SDK** | 2 upstream issues filed: gateway metadata dropped, parallel tool errors marked on the wrong span |
| **Code** | [github.com/codeswithroh/hearth](https://github.com/codeswithroh/hearth) (MIT). Every number below is regenerated from `results/` |

## What I Built

**Hearth** runs a house from plain speech: "going to bed: lights off except the bedside lamp, lock up, bedroom to 18". It drives lights, thermostats, locks, blinds, lists and timers through seven tools shaped like Home Assistant's: an area *or* a list of devices, enums for colours and modes, bounded numbers. Optional parameters are nullable, which turned out to matter more than anything else here.

To score it I wrote 24 tasks. Each one is checked against the house's final state: what was asked changed, **and nothing else did**. Turning off the kitchen lights and also unlocking the back door is a fail, whatever the reply says. The checker's verdict goes into the trace as a `gen_ai.decide` span, so every conversation in Sentry ends with a pass or fail row.

## Demo

![Hearth running live: "going to bed" turns every light off except the bedside lamp and locks the doors. The two model calls were served by Wafer, then Doubleword](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/10-live-agent.gif)

Hearth running live on default routing. One request, two model calls, and OpenRouter served them from two different companies (Wafer, then Doubleword). Every reply links to its trace in Sentry.

![The site: front page, overview of every tool call by host, the runs table, Z.AI's page, the failure types, Decart beside Cloudflare, the argument checker and the routing builder](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/09-explorer.gif)

**Try it without an API key: [hearth-explorer.vercel.app](https://hearth-explorer.vercel.app).** The [dashboard](https://hearth-explorer.vercel.app/explorer) replays all 312 traced tasks: which hosts broke tool calls and how, a matrix of every run, and any trace side by side with the same task on another host (the model's reasoning, the arguments the host sent back, the checker's verdict). It also works on your own agent. Paste tool arguments to check and repair them, build an OpenRouter routing rule from limits you set, or import your own runs. Imported data stays in your browser. The full app (talk to the house, pick which host serves the model) runs locally with your own OpenRouter key: `uv run uvicorn hearth.web:app`.

## Code

{% github codeswithroh/hearth %}

`hearth/tracing.py` is the Sentry setup, `hearth/bench.py` runs the experiment, `hearth/args_audit.py` classifies every tool call, and `tests/test_pipeline.py` reproduces the tracing bugs offline with a mock OpenRouter.

## How I Traced My Agent with Sentry

`sentry-sdk` 3.1.0 with `OpenAIAgentsIntegration`. The integration instruments the harness without touching agent code: `invoke_agent`, `chat` and `execute_tool` spans with tokens, messages and tool definitions.

```text
hearth.task office_72f_cool              one task = one trace = one Sentry conversation
└─ invoke_agent hearth
   ├─ chat z-ai/glm-5.3                  + openrouter.provider, openrouter.cost_usd,
   │                                       response id, finish reason, reasoning text
   ├─ execute_tool set_climate           + openrouter.provider, hearth.args_repaired
   └─ chat z-ai/glm-5.3
decide hearth/state-checker              did the house end up exactly as asked?
```

### The experiment

OpenRouter serves one model name from many hosts. `z-ai/glm-5.3` has 50 endpoints: fp4, nvfp4 and fp8 builds, from $0.07 to $2.10 per million input tokens. By default it load-balances between them, so the same agent code runs on whichever host comes up, and can change host between two calls of the same task (it did in 51 of 264 tasks).

I ran the 24 tasks with routing pinned to one host at a time (`provider.order`, no fallbacks) and on default routing. Same model, prompt, tools, `temperature=0`. I ran everything twice: a first sweep across 39 model-and-host pairs, then a second run of the interesting hosts straight into Sentry, which is where every screenshot below comes from. Both runs agree.

## What the Traces Showed

### 1. Stock Sentry can't see the variable that matters

This is a `chat` span exactly as the integration sends it, from a task where Z.AI looped eight times:

![Stock chat span: gen_ai.provider.name is openai, no response id, no finish reason](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/03-stock-chat-span-provider-openai.jpg)

`gen_ai.provider.name` is hardcoded to `"openai"` because the client is the OpenAI SDK. OpenRouter's response says which host served the call (`"provider": "Decart"`) and what it billed (`"usage": {"cost": 0.00229}`), and the integration drops both, along with the reasoning text. Chat Completions spans also never get `gen_ai.response.id` or `finish_reasons`, though the Anthropic and Google GenAI integrations set them.

So the AI Agents dashboard showed GLM-5.3 as one row with one tool error rate, and that rate meant nothing.

**The tracing fix** is about 150 lines in `hearth/tracing.py`. An `httpx` transport reads the response OpenRouter sends back, and `before_send_span` writes the missing fields onto the matching `chat` span. The tool calls in that response are keyed by trace, tool name and raw arguments, so the `execute_tool` span that runs them gets the host too. Now Explore can group anything by `openrouter.provider`.

### 2. Tool failures, by who served the model

![Explore: execute_tool spans grouped by openrouter.provider, sorted by failure rate](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/04-explore-tool-failure-rate-by-host.jpg)

| Model @ host, pinned | Tool calls | Rejected | Tasks passed |
| --- | --- | --- | --- |
| GLM-5.3 @ **Z.AI** (fp8, the model's maker) | 125 | **44.8%** | 17/24 |
| Qwen3.8-27B @ **DeepInfra** | 72 | 29.2% | 23/24 |
| GLM-5.3 @ **Decart** (fp4) | 64 | 21.9% | 20/24 |
| DeepSeek-V4.1-Flash @ **Wafer** | 48 | 20.8% | 23/24 |
| DeepSeek-V4.1-Flash @ **CoreWeave** | 0 | every request: HTTP 400 | 0/24 |
| GLM-5.3 @ Cloudflare, Wafer · DeepSeek @ Baidu · Qwen @ ModelRun | 167 | 0% | 95/96 |

The screenshot groups every tool span by who served it, default routing included, so its counts run a little higher than the pinned runs in the table. The dashboard shows Decart at 34.4% because it also counts 8 calls where the value was dropped but the call still validated. Section 4 is about those.

The first sweep found the same five hosts and nothing else. Of the 39 model-and-host pairs that returned tool calls, 35 never sent a malformed one. CoreWeave never got that far.

Z.AI was also the slowest (p95 9.05 s per call, against 2.7 s on Cloudflare) and the most expensive per task: $0.0067, 8× Cloudflare. Part of that is retries. Every rejected call is another round trip carrying the whole conversation.

### 3. Five hosts, five ways to break a tool call

Opening the red spans showed the raw arguments. Then I classified all 1,282 tool calls from the first sweep (`hearth/args_audit.py`):

| Model @ host | Broken | What the host sent |
| --- | --- | --- |
| GLM-5.3 @ Z.AI | 40 of 101 | JSON `null` as the string `"null"` |
| Qwen3.8-27B @ DeepInfra | 21 of 81 | Python's `None` as the string `"None"` |
| GLM-5.3 @ Decart | 18 of 51 | strings JSON-encoded twice: `"mode": "\"cool\""`, and enum values dropped to `null` |
| DeepSeek-V4.1-Flash @ Wafer | 9 of 48 | plain strings JSON-encoded twice |
| DeepSeek-V4.1-Flash @ CoreWeave | 24 of 24 requests | HTTP 400 before the model ran |

```json
// Z.AI, "turn off the kitchen lights"
{"area": "kitchen", "brightness": 0, "color": "null", "lights": null, "on": false}
// DeepInfra, same request, Qwen
{"on": false, "area": "kitchen", "lights": null, "brightness": null, "color": "None"}
```

`"None"` gives it away. That's Python's `repr(None)`: the host's tool-call parser turns the model's output into Python values and back, and stringifies the nulls on the way out. These failures hit **nullable** parameters, and the Agents SDK makes every optional parameter nullable.

CoreWeave fails from the other side. The Agents SDK sends tools with `strict: true`. I bisected the request: CoreWeave accepts strict tools unless a schema has a nullable field, then rejects the whole request. Three of my seven tools have one.

The part I didn't expect: **Z.AI and Decart both advertise `strict_tool_schemas` support** in OpenRouter's endpoint list, and both return arguments that break the strict schema they were sent.

### 4. The trace that convinced me it's the host

![Agent Activity on the Decart trace: eight set_climate calls with mode null](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/05-decart-timeline-mode-null.jpg)

Back to the opening. Decart's double-encoding is easy to blame on the host. A `null` instead of `"cool"` could be the model. What settled it for me was the Conversations view with the reasoning rows switched on:

![Transcript: "I keep making the same mistake. The mode parameter needs to be cool, not null."](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/06-decart-transcript-reasoning.jpg)

The thinking and the tool call come from the same generation. The thinking says `"cool"` every turn, and the arguments say `null` every turn. Across both runs, on the two tasks that need a mode, Decart dropped it in 48 of 76 `set_climate` calls. Twelve other hosts served the same two tasks: 0 of 56. I can't see inside Decart, so I'm calling this very likely, not proven. Repairing the arguments can't fix it either: there's no value left to repair.

### 5. Cost: Sentry prices every host the same

Sentry estimates cost from one listed price per model. OpenRouter lists GLM-5.3 at Wafer's price. My chat spans now carry both numbers, so Explore can put them side by side:

![Explore: Sentry's estimated cost vs OpenRouter's billed cost, grouped by host](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/08-cost-estimate-vs-billed-by-host.jpg)

| Model @ host | Sentry's estimate | OpenRouter billed | Billed ÷ estimate |
| --- | --- | --- | --- |
| GLM-5.3 @ Z.AI | $0.0386 | $0.1603 | **4.2×** |
| GLM-5.3 @ Decart | $0.0248 | $0.0390 | 1.6× |
| GLM-5.3 @ Cloudflare | $0.0132 | $0.0210 | 1.6× |
| GLM-5.3 @ Wafer | $0.0212 | $0.0222 | 1.05× |
| Qwen3.8-27B @ ModelRun | $0.0265 | $0.0203 | 0.77× |
| Qwen3.8-27B @ DeepInfra | $0.0608 | $0.0309 | **0.51×** |

For the stock run, Sentry's dashboard showed $0.085. OpenRouter billed $0.269.

Sentry already has the fix. If a span carries a numeric `gen_ai.cost.total_tokens`, Sentry keeps it instead of estimating. The transport now copies OpenRouter's billed cost there.

## How I Fixed It

**1. Make the host visible.** That's the tracing fix above. Without it, nothing in sections 2 to 5 is findable.

**2. Repair at the tool boundary, and say so.** `normalize_arguments()` in `hearth/agent.py` runs before the Agents SDK validates arguments. For nullable fields it turns `"null"` and `"None"` back into `null`, and it unwraps strings encoded twice. It doesn't hide the bug: each repaired call gets `hearth.args_repaired` and the raw arguments on its `execute_tool` span.

![Explore, fixed run: zero failures, and every repair attributed to the host that needed it](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/07-fixed-repairs-by-host.jpg)

| GLM-5.3 on Z.AI | Before | After |
| --- | --- | --- |
| Tasks passed | 17/24 | 23/24 |
| Failed tool calls | 56 of 125 | 0 of 44 (18 repaired) |
| Billed per task | $0.00668 | $0.00282 (−58%) |

The repair runs on every host. In this run only Z.AI and Decart triggered it. Decart still lost 2 tasks to the dropped-enum loop, which no repair can fix.

**3. An alert, not a blocklist.** I could put Z.AI, Decart, DeepInfra and Wafer on OpenRouter's `ignore` list. But hosts come and go every week, and the next one will break in a sixth way. A Sentry alert on `span.op:gen_ai.execute_tool has:hearth.args_repaired`, grouped by `openrouter.provider`, says when a new host starts.

**What didn't work:** OpenRouter's `require_parameters: true` should keep requests away from hosts that can't honour them. For my request it removed 46 of GLM-5.3's 50 endpoints, healthy ones included.

## Two gaps in Sentry's own SDK

**Gateway metadata is dropped.** Section 1, written up as an issue with a proposed scope: response id, finish reasons, a real `gen_ai.provider.name` for OpenAI-compatible gateways, and the billed cost and reasoning when the response has them. Filed as [getsentry/sentry-python#8497](https://github.com/getsentry/sentry-python/issues/8497).

**Parallel tool calls mark the wrong span.** In my first Sentry run, some successful `get_state` calls showed in red. The integration enters each `execute_tool` span with `__enter__()` in a run hook. Parallel tool calls run as separate asyncio tasks that share one `Scope`, so the last span entered becomes "current" for all of them. When one tool fails, the error hook marks the scope's current span, which can be its sibling. A successful call goes red, and the dashboard's tool error rate counts it. The repro runs offline in `tests/test_pipeline.py`. My workaround sets each tool span's status from its own result in the transport, and the issue proposes marking the span the SDK already stores on the `ToolContext`. Filed as [getsentry/sentry-python#8498](https://github.com/getsentry/sentry-python/issues/8498).

## What I checked and didn't claim

- **I tightened my checker before trusting it.** "Lock up the house" was failing hosts for also closing the garage, which is reasonable. Rescoring changed 9 of 240 verdicts. The host ranking didn't move.
- **Tenstorrent, Alibaba and Cerebras returned 404** for my account (OpenRouter's tier filter), and Parasail, Inceptron and Chutes rate-limited or timed out. That's availability, not correctness, so they aren't in the tables.
- **My own first fix was wrong.** I marked failed tool spans with `get_current_span()`. With parallel calls that's a sibling, which is how I found the SDK bug above.
- **I expected a custom `failure_error_function` to turn handled tool errors green** in Sentry. It doesn't, and that's correct: the SDK also reports them through a hook Sentry patches.
- **Some failures are the model's own.** Z.AI's one remaining failure after the fix touched the kitchen ceiling light while setting the under-cabinet lights. GLM-5.3 made that same mistake on 10 different hosts, so it isn't counted against Z.AI.

## Traces and Screenshots

Every screenshot is from the Sentry project the runs sent to (release `hearth@0.2.0`). The sections above use them where they make a point. These two set the scene:

![AI Agents dashboard, 24 hours: 1,362 LLM calls, 2.03M tokens, 857 tool calls](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/01-ai-agents-overview.jpg)

The AI Agents overview after the runs: 1,362 model calls, 2.03M tokens and 857 tool calls in one day. GLM-5.3 shows up as one model here, whoever served it. That's the gap section 1 is about.

![Trace waterfall: Z.AI loops chat → set_light eight times over 33.57 s](https://raw.githubusercontent.com/codeswithroh/hearth/main/docs/screenshots/02-stock-zai-loop-waterfall.jpg)

A stock trace, before any of my tracing changes: "set the under-cabinet lights to 40%" on Z.AI. Eight `chat` → `execute_tool set_light` rounds and 33.57 s for a one-call task. Nothing on the spans says who served them.

| Screenshot | Sentry view | What it backs up |
| --- | --- | --- |
| 01 | Dashboards → AI Agents → Overview | Scale of the run: calls, tokens, tool calls |
| 02 | Trace waterfall (AI Spans) | A retry loop, stock instrumentation |
| 03 | Span attributes | `gen_ai.provider.name` is `openai`, no response id |
| 04 | Explore, `execute_tool` by `openrouter.provider` | Failure rate per host |
| 05, 06 | Conversations, Agent Activity timeline and transcript | Decart drops `"cool"` eight times |
| 07 | Explore, fixed release | Zero failures, every repair attributed to a host |
| 08 | Explore, estimated vs billed cost by host | Sentry's estimate is off by 0.5× to 4.2× |

Sentry trace links only open for members of my org, so the [dashboard](https://hearth-explorer.vercel.app/explorer) carries the same spans for anyone: all 312 traced tasks, with the reasoning and raw tool arguments as Sentry recorded them.

## Bonus

- **Broken tool calls:** five hosts, five failure modes, 1,282 calls classified, and a repair that stays visible in Sentry.
- **Wasted tokens:** on Z.AI, rejected calls and their retries were most of the bill: −58% per task once repaired. The Decart loop burned eight model calls on a value that was already lost.
- **Conversations:** every task is one conversation with the reasoning rows filled in and the checker's verdict as the last row, which is how section 4 was found.

All of this cost under $2 of OpenRouter credit.
