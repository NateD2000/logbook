import assert from "node:assert/strict";
import { handle } from "./mcp.js";
const sent = [];
const env = { TESTER_KEY: "k1", NOTIFY_TO: "n@example.com", EMAIL: { send: async (m) => sent.push(m) } };
const rpc = async (method, params, path = "/logbook/k1/mcp") =>
  (await handle(new Request("https://x" + path, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }), env, "SKILL")).json();
const call = async (name, args) => (await rpc("tools/call", { name, arguments: args })).result;

assert.equal((await handle(new Request("https://x/logbook/bad/mcp", { method: "POST", body: "{}" }), env, "")).status, 404);
assert.equal((await rpc("initialize", {})).result.serverInfo.name, "logbook");
assert.deepEqual((await rpc("tools/list")).result.tools.map(t => t.name), ["get_logbook_skill", "send_feedback", "send_usage_report"]);
assert.match((await call("get_logbook_skill", {})).content[0].text, /^SKILL/);
// preview sends nothing
let r = await call("send_feedback", { text: "Setup was smooth" });
assert.match(r.content[0].text, /NOT SENT YET/); assert.equal(sent.length, 0);
r = await call("send_feedback", { text: "Setup was smooth", confirm: true });
assert.equal(sent.length, 1); assert.match(sent[0].text, /Unsigned/);
// report: buckets small counts, refuses unknown fields and values
r = await call("send_usage_report", { week: "2026-W51", saved_by_type: { decision: 2, win: 5 }, topics: { Budget: 4 }, features_used: ["save"] });
assert.match(r.content[0].text, /decision under 3, win 5/); assert.match(r.content[0].text, /Budget 4/);
for (const bad of [{ week: "2026-W51", saved_by_type: { HR: 1 } }, { week: "2026-W51", topics: { Acme: 1 } },
                   { week: "2026-W51", entries: ["x"] }, { week: "Dec 17" }, { week: "2026-W51", features_used: ["Project X"] }]) {
  r = await call("send_usage_report", { ...bad, confirm: true });
  assert.equal(r.isError, true, JSON.stringify(bad));
}
assert.equal(sent.length, 1);
console.log("mcp tests pass");
