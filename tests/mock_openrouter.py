"""Offline stand-in for OpenRouter, for testing the tracing pipeline only.
Route "good/x" answers correctly; route "bad/x" first sends a schema-violating call."""
import json, threading
from http.server import BaseHTTPRequestHandler, HTTPServer

def _resp(provider, msg, finish):
    return {"id": "gen-mock", "provider": provider, "model": "z-ai/glm-5.3", "object": "chat.completion", "created": 1,
            "choices": [{"index": 0, "finish_reason": finish, "native_finish_reason": finish, "message": msg}],
            "usage": {"prompt_tokens": 900, "completion_tokens": 60, "total_tokens": 960, "cost": 0.0021,
                      "completion_tokens_details": {"reasoning_tokens": 30}}}

class H(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        route = ((body.get("provider") or {}).get("order") or ["good/x"])[0]
        provider = "BadCo" if route.startswith("bad") else "GoodCo"
        msgs = body["messages"]
        tool_msgs = [m for m in msgs if m.get("role") == "tool"]
        if tool_msgs and "rejected" not in str(tool_msgs[-1].get("content")) and "error occurred" not in str(tool_msgs[-1].get("content")):
            r = _resp(provider, {"role": "assistant", "content": "Kitchen lights are off.", "reasoning": "done"}, "stop")
        else:
            bad = provider == "BadCo" and len(tool_msgs) == 0
            args = {"on": False, "area": "\"kitchen\"" if bad else "kitchen", "brightness": None, "lights": None, "color": "null" if bad else None}
            r = _resp(provider, {"role": "assistant", "content": None, "reasoning": "User wants kitchen lights off; call set_light.",
                                 "tool_calls": [{"id": f"c{len(msgs)}", "type": "function",
                                                 "function": {"name": "set_light", "arguments": json.dumps(args)}},
                                                {"id": f"s{len(msgs)}", "type": "function",
                                                 "function": {"name": "get_state", "arguments": "{}"}}]}, "tool_calls")
        b = json.dumps(r).encode()
        self.send_response(200); self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass

def start(port=8799):
    srv = HTTPServer(("127.0.0.1", port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
