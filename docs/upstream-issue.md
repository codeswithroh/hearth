<!-- DRAFT. Not posted. Post to github.com/getsentry/sentry-python/issues only after Rohit approves. -->

# OpenAI integration: Chat Completions spans miss response id, finish reasons, and OpenAI-compatible gateway metadata (OpenRouter provider, billed cost, reasoning)

### How do you use Sentry?

Sentry SaaS (sentry.io)

### Version

sentry-sdk 3.1.0 (also on `master` as of 2026-12-11), openai 3.66.0

### Steps to Reproduce

Call any OpenAI-compatible endpoint through `openai.chat.completions.create` with tracing on. OpenRouter shown here, since it is how most people run open-weight models:

```python
client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=...)
client.chat.completions.create(model="z-ai/glm-5.3", messages=[...], tools=[...],
                               extra_body={"usage": {"include": True}})
```

The response body includes:

```json
{"id": "gen-...", "provider": "Fireworks",
 "choices": [{"finish_reason": "tool_calls", "message": {"reasoning": "...", "tool_calls": [...]}}],
 "usage": {"prompt_tokens": 1619, "completion_tokens": 54, "cost": 0.00033839,
           "completion_tokens_details": {"reasoning_tokens": 35}}}
```

### Expected Result

The `gen_ai.chat` span carries what the response says, the way the Anthropic and Google GenAI integrations already do:

- `gen_ai.response.id`
- `gen_ai.response.finish_reasons`
- `gen_ai.provider.name` that is not `"openai"` when `base_url` is not OpenAI (e.g. `openrouter`)
- the serving upstream when the gateway reports it (OpenRouter: top-level `provider`)
- `gen_ai.cost.total_tokens` from `usage.cost` when the gateway reports a billed cost (Sentry already prefers a numeric `gen_ai.cost.total_tokens` over its own estimate)
- the reasoning text as a `{"type": "reasoning"}` part in `gen_ai.output.messages`, so Conversations shows the thinking row

### Actual Result

```
gen_ai.provider.name = openai           # hardcoded in 6 places
gen_ai.response.model = z-ai/glm-5.3
gen_ai.usage.* = ...                    # tokens are fine
# no gen_ai.response.id
# no gen_ai.response.finish_reasons
# OpenRouter's "provider", "usage.cost" and "message.reasoning" are dropped
```

Why it matters: OpenRouter serves one model name from many hosts (50 endpoints for `z-ai/glm-5.3`, fp4 to fp8,
$0.07 to $2.10 per million input tokens). Default routing changes host between calls inside one agent run. In
measurements with a traced agent (24 tasks per host, same prompt, tools and temperature), the host that served
GLM-5.3 decided whether 45% of tool calls failed (Z.AI) or none did (Cloudflare), and p95 call latency ran from
2.7 s to 9.1 s. Sentry's cost estimate was 4.2x below what OpenRouter billed on one host and 2x above it on another
(DeepInfra, Qwen3.8-27B). None of that is visible in Sentry today because every span is the same `openai` /
`z-ai/glm-5.3`, and cost is estimated at one list price.

Proposed change (happy to send a PR once a maintainer agrees on scope), Chat Completions path only:
1. Always: set `gen_ai.response.id` and `gen_ai.response.finish_reasons` (non-streaming and streaming).
2. Derive `gen_ai.provider.name` from the client's `base_url` host for known gateways, falling back to `openai`.
3. When present on the response: `provider` -> a gateway-upstream attribute (name to agree), `usage.cost` -> `gen_ai.cost.total_tokens`,
   `message.reasoning` / `reasoning_content` -> reasoning part.
