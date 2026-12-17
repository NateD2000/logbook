// End-to-end test of the Logbook site and connector with an in-memory D1 stand-in. Run: node mcp/test.mjs
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { route, sweep } from "./src/index.js";
import { privacyIssues } from "./src/tools.js";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const D1 = { prepare: (sql) => ({ bind: (...a) => ({
  first: async () => db.prepare(sql).get(...a) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...a) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) }) }) };
const mails = [];
const env = { DB: D1, NOTIFY_TO: "admin@example.com", KV: { get: async () => "SKILL TEXT" }, EMAIL: { send: async (m) => mails.push(m) } };
const O = "https://nateholmes.ai";
const req = (path, init = {}) => route(new Request(O + path, init), env);
const form = (o) => new URLSearchParams(o);
const lastCode = () => /(\d{6})/.exec(mails.at(-1).subject)[1];

// privacy checks
assert.deepEqual(privacyIssues("The weekly review was clear and quick."), []);
for (const bad of ["Email me at a@b.co", "See acme.com", "Call 303 555 1234", "It saved $40k", "The merger notes", "Dana liked it", "Ticket 48213"])
  assert.ok(privacyIssues(bad).length, bad);

// public pages
for (const p of ["/logbook", "/logbook/setup", "/logbook/privacy", "/logbook/terms", "/logbook/it"]) assert.equal((await req(p)).status, 200, p);
assert.equal((await req("/logbook/nope")).status, 404);
assert.match(await (await req("/logbook/it")).text(), /mailto:\?subject=/);

// terms: no request without agreeing; no page names the developer
const nm = mails.length;
assert.equal((await req("/logbook", { method: "POST", body: form({ email: "vic@example.com" }) })).status, 400);
assert.equal(mails.length, nm, "no notice without agreement");
for (const p of ["/logbook", "/logbook/setup", "/logbook/privacy", "/logbook/terms", "/logbook/it"]) assert.doesNotMatch(await (await req(p)).text(), /\bNate\b|Holmes/, p);

// request access: the developer is told, the same answer for repeats
let r = await req("/logbook", { method: "POST", body: form({ email: "Tess@Example.com", agree: "yes" }) });
assert.match(await r.text(), /If your address is approved/);
assert.equal(mails.at(-1).to, "admin@example.com");
const n = mails.length;
await req("/logbook", { method: "POST", body: form({ email: "tess@example.com", agree: "yes" }) });
assert.equal(mails.length, n, "no second notice for the same address");

// one-tap approve link: opening it changes nothing, the button approves, the link works once
await req("/logbook", { method: "POST", body: form({ email: "uma@example.com", agree: "yes" }) });
const link = /\/logbook\/approve\?t=[\w-]+/.exec(mails.at(-1).text)[0];
r = await req(link);
assert.match(await r.text(), /uma@example.com<\/b> asked/);
assert.equal(db.prepare("SELECT status FROM accounts WHERE email='uma@example.com'").get().status, "pending");
const at = new URL(O + link).searchParams.get("t");
assert.equal((await req("/logbook/approve", { method: "POST", headers: { Origin: "https://evil.example" }, body: form({ t: at, action: "approve" }) })).status, 403);
await req("/logbook/approve", { method: "POST", body: form({ t: at, action: "approve" }) });
assert.equal(db.prepare("SELECT status FROM accounts WHERE email='uma@example.com'").get().status, "approved");
assert.equal(mails.at(-1).to, "uma@example.com");
assert.equal((await req(link)).status, 410);
assert.equal((await req("/logbook/approve?t=nope")).status, 410);

// connector refuses without a token and points at its metadata
r = await req("/logbook/mcp", { method: "POST", body: "{}" });
assert.equal(r.status, 401);
assert.match(r.headers.get("WWW-Authenticate"), /oauth-protected-resource\/logbook\/mcp/);
assert.equal((await (await req("/.well-known/oauth-authorization-server/logbook")).json()).token_endpoint, `${O}/logbook/token`);

// registration only for Claude
assert.equal((await req("/logbook/register", { method: "POST", body: JSON.stringify({ redirect_uris: ["https://evil.example/cb"] }) })).status, 400);
const client = await (await req("/logbook/register", { method: "POST", body: JSON.stringify({ redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] }) })).json();

// PKCE
const verifier = "v".repeat(50);
const challenge = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))).toString("base64url");
const authq = "/logbook/authorize?" + form({ client_id: client.client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback", response_type: "code", code_challenge: challenge, code_challenge_method: "S256", state: "s1" });
assert.equal((await req("/logbook/authorize?client_id=x")).status, 400);

// not approved yet: same page, no code sent
let before = mails.length;
r = await req(authq, { method: "POST", body: form({ step: "email", email: "tess@example.com" }) });
assert.match(await r.text(), /If <b>tess@example.com<\/b> is approved/);
assert.equal(mails.length, before);

// the developer signs in to admin with a code and approves
assert.equal((await req("/logbook/admin")).status, 200);
await req("/logbook/admin", { method: "POST", headers: { Origin: O }, body: form({ step: "email", email: "admin@example.com" }) });
r = await req("/logbook/admin", { method: "POST", headers: { Origin: O }, body: form({ step: "code", email: "admin@example.com", code: lastCode() }) });
const cookie = r.headers.get("Set-Cookie").split(";")[0];
assert.match(r.headers.get("Set-Cookie"), /HttpOnly; Secure; SameSite=Strict; Max-Age=2592000/);
assert.equal((await req("/logbook/admin", { method: "POST", headers: { Cookie: cookie, Origin: "https://evil.example" }, body: form({ email: "tess@example.com", action: "approve" }) })).status, 403);
await req("/logbook/admin", { method: "POST", headers: { Cookie: cookie, Origin: O }, body: form({ email: "tess@example.com", action: "approve" }) });
assert.equal(mails.at(-1).to, "tess@example.com");
// someone else can't get an admin code
before = mails.length;
await req("/logbook/admin", { method: "POST", headers: { Origin: O }, body: form({ step: "email", email: "tess@example.com" }) });
assert.equal(mails.length, before);

// tester signs in: wrong code refused, right code redirects with code and state
await req(authq, { method: "POST", body: form({ step: "email", email: "tess@example.com" }) });
const code = lastCode();
r = await req(authq, { method: "POST", body: form({ step: "code", email: "tess@example.com", code: "000000" === code ? "111111" : "000000" }) });
assert.match(await r.text(), /didn&#39;t work/);
r = await req(authq, { method: "POST", body: form({ step: "code", email: "tess@example.com", code }) });
assert.equal(r.status, 302);
const back = new URL(r.headers.get("Location"));
assert.equal(back.searchParams.get("state"), "s1");

// token: bad verifier fails, and the code then can't be reused
const tok = (o) => req("/logbook/token", { method: "POST", body: form(o) });
const grant = { grant_type: "authorization_code", code: back.searchParams.get("code"), client_id: client.client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback" };
assert.equal((await tok({ ...grant, code_verifier: "wrong" })).status, 400);
r = await req(authq, { method: "POST", body: form({ step: "email", email: "tess@example.com" }) });
r = await req(authq, { method: "POST", body: form({ step: "code", email: "tess@example.com", code: lastCode() }) });
grant.code = new URL(r.headers.get("Location")).searchParams.get("code");
const t = await (await tok({ ...grant, code_verifier: verifier })).json();
assert.ok(t.access_token && t.refresh_token);
assert.equal((await tok({ ...grant, code_verifier: verifier })).status, 400, "auth code works once");

// tools
const rpc = async (method, params) => (await req("/logbook/mcp", { method: "POST", headers: { Authorization: `Bearer ${t.access_token}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json();
const call = async (name, args) => (await rpc("tools/call", { name, arguments: args })).result;
assert.equal((await rpc("tools/list")).result.tools.length, 5);
assert.match((await call("get_logbook_skill", {})).content[0].text, /SKILL TEXT/);
let c = await call("send_feedback", { text: "Setup was smooth." });
assert.match(c.content[0].text, /NOT SENT YET/);
c = await call("send_feedback", { text: "Dana at Acme hated it", confirm: true });
assert.equal(c.isError, true);
assert.match(c.content[0].text, /looks like a name/);
c = await call("send_feedback", { text: "Setup was smooth.", confirm: true });
assert.match(c.content[0].text, /Sent to the developer/);
assert.match(mails.at(-1).text, /admin/);
assert.doesNotMatch(mails.at(-1).text, /smooth/, "notice has no contents");
c = await call("send_usage_report", { week: "2026-W51", saved_by_type: { decision: 2, win: 5 }, topics: { Budget: 4 }, features_used: ["save"], confirm: true });
assert.match(c.content[0].text, /decision under 3, win 5/);
for (const bad of [{ week: "2026-W51", saved_by_type: { HR: 1 } }, { week: "2026-W51", topics: { Acme: 1 } }, { week: "2026-W51", entries: ["x"] }, { week: "Dec 17" }, { week: "2026-W51", comment: "Revenue fell 12%" }])
  assert.equal((await call("send_usage_report", { ...bad, confirm: true })).isError, true, JSON.stringify(bad));
let mine = (await call("show_my_data", {})).content[0].text;
assert.match(mine, /Setup was smooth/);
assert.match(mine, /Week 2026-W51/);

// nightly sweep deletes stored text a rule now catches
db.prepare("UPDATE reports SET free='Dana liked it', text='Dana liked it' WHERE kind='feedback'").run();
await sweep(env);
mine = (await call("show_my_data", {})).content[0].text;
assert.doesNotMatch(mine, /Dana/);
assert.match(mine, /Week 2026-W51/);

// delete my data
await call("delete_my_data", { all: true });
assert.match((await call("show_my_data", {})).content[0].text, /Nothing is stored/);

// refresh works once; removing the account cuts access and deletes data
const rf = { grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: client.client_id };
const t2 = await (await tok(rf)).json();
assert.ok(t2.access_token);
assert.equal((await tok(rf)).status, 400, "refresh token works once");
await req("/logbook/admin", { method: "POST", headers: { Cookie: cookie, Origin: O }, body: form({ email: "tess@example.com", action: "remove" }) });
assert.equal((await req("/logbook/mcp", { method: "POST", headers: { Authorization: `Bearer ${t2.access_token}` }, body: "{}" })).status, 401);

// escaping
assert.doesNotMatch(await (await req(authq, { method: "POST", body: form({ step: "email", email: "<x>@a.io" }) })).text(), /<x>/);
console.log("logbook site and connector: all checks pass");
