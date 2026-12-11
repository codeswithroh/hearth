<!-- DRAFT. Not posted. Post to github.com/getsentry/sentry-python/issues only after Rohit approves. -->

# OpenAI Agents integration: with parallel tool calls, a failing tool marks its sibling's execute_tool span as errored

### How do you use Sentry?

Sentry SaaS (sentry.io)

### Version

sentry-sdk 3.1.0, openai-agents 0.27

### Steps to Reproduce

1. An agent with two function tools and `parallel_tool_calls=True`.
2. The model returns two tool calls in one turn: `set_light` with invalid arguments, and `get_state` with `{}`.
3. `set_light` fails validation, so the Agents SDK calls `attach_error_to_current_span`. `get_state` succeeds.

Repro script: `tests/test_pipeline.py` in https://github.com/REPO (offline mock, no API key needed).

### Expected Result

`execute_tool set_light` has status `error`. `execute_tool get_state` has status `ok`.

### Actual Result

Both spans have status `error`. `get_state`'s span records a normal result (the house state) and is still red.

### Cause

`_SentryRunHooks.on_tool_start` enters each `execute_tool` span with `span.__enter__()`. Parallel tool calls run
as separate asyncio tasks, but they share the same `Scope` object, so the last span entered becomes the current
span for all of them. `sentry_attach_error_to_current_span` then sets `get_current_scope().span.status = ERROR`
on whichever tool span was entered last, not on the one that failed. Any child span or attribute set from inside a
parallel tool lands on the wrong sibling for the same reason.

Impact: tool error rates in the AI Agents dashboard and Explore count successful parallel siblings as failures,
and `sentry_sdk.get_current_span()` inside a parallel tool returns a sibling's span, so attributes set from tool
code land on the wrong span.

### Workaround

Set the status from the tool's own result before sending (the integration already treats a result starting with
"An error occurred while running the tool" as a failure in `update_execute_tool_span`). A fix in the SDK could
keep the span on the `ToolContext` (it already does: `context._sentry_execute_tool_span`) and mark that span in
the error hook instead of the scope's current span.
