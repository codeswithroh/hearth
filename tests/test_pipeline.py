import asyncio, json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import mock_openrouter
mock_openrouter.start()
os.environ.update(HEARTH_BASE_URL="http://127.0.0.1:8799/v1", OPENROUTER_API_KEY="x", SENTRY_AGENT_HINTS="0",
                  HEARTH_SPAN_LOG="results/test/spans.jsonl")
os.environ.pop("SENTRY_DSN", None)
for f in Path("results/test").glob("*"): f.unlink()
from hearth import tracing, bench
from hearth.tasks import TASKS_BY_ID
variant = sys.argv[1] if len(sys.argv) > 1 else "as-shipped"
tracing.init_sentry(environment="test", real_cost=(variant == "fixed"))
rows = asyncio.run(bench.run_matrix("z-ai/glm-5.3", ["good/x", "bad/x"], variant, tasks=[TASKS_BY_ID["kitchen_off"]],
                                    out=Path("results/test/rows.jsonl")))
import sentry_sdk; sentry_sdk.flush(5)
spans = [json.loads(l) for l in open("results/test/spans.jsonl")]
def items(o):
    if isinstance(o, dict):
        if "attributes" in o and "span_id" in o: yield o
        for v in o.values(): yield from items(v)
    elif isinstance(o, list):
        for v in o: yield from items(v)
def g(a, k):
    v = a.get(k); return v.get("value") if isinstance(v, dict) else v
for s in (x for sp in spans for x in items(sp)):
    a = s["attributes"]
    op = g(a, "sentry.op")
    if op and (op.startswith("gen_ai") or op.startswith("hearth")):
        print(f"{s['name']:34} status={s.get('status'):6} route={g(a,'hearth.route') or g(a,'openrouter.route')} prov={g(a,'openrouter.provider')} "
              f"cost={g(a,'gen_ai.cost.total_tokens')} billed={g(a,'openrouter.cost_usd')} conv={g(a,'gen_ai.conversation.id')} err={g(a,"error.type")} repaired={g(a,"hearth.args_repaired")}")
