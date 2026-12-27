// End-to-end test of the Logbook site and connector with an in-memory D1 stand-in. Run: node mcp/test.mjs
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { route, sweep, handle } from "./src/index.js";
import { privacyIssues } from "./src/tools.js";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
let dbFails = () => false; // set to simulate a database error on a matching write
const D1 = {
  batch: async (stmts) => { // one transaction, like D1
    db.exec("BEGIN");
    try { const out = []; for (const s of stmts) out.push(await s.run()); db.exec("COMMIT"); return out; }
    catch (e) { db.exec("ROLLBACK"); throw e; }
  },
  prepare: (sql) => ({ bind: (...a) => ({
  first: async () => db.prepare(sql).get(...a) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...a) }),
  run: async () => { if (dbFails(sql, a)) throw new Error("D1_ERROR: D1 DB is overloaded."); return { meta: { changes: Number(db.prepare(sql).run(...a).changes) } }; } }) }) };
const mails = [];
const env = { DB: D1, NOTIFY_TO: "admin@example.com", KV: { kv: new Map([["skill", "SKILL TEXT"]]), async get(k) { return this.kv.get(k) ?? null; }, async put(k, v) { this.kv.set(k, v); } }, EMAIL: { send: async (m) => mails.push(m) } };
const O = "https://nateholmes.ai";
const req = (path, init = {}) => route(new Request(O + path, init), env);
const form = (o) => new URLSearchParams(o);
const lastLink = () => /\/logbook\/magic\?t=([\w-]+)/.exec(mails.at(-1).text)[1];
const mlOf = (r) => /lb_ml=[^;]+/.exec(r.headers.get("Set-Cookie"))[0];
const confirmLink = (t, cookie = "", n = "") => req("/logbook/magic", { method: "POST", headers: { Origin: O, ...(cookie ? { Cookie: cookie } : {}) }, body: form({ t, n }) });
const shownNumber = async (r) => /asked for this number: <b[^>]*>(\d+)</.exec(await r.text())[1];

let r0;
// privacy checks
assert.deepEqual(privacyIssues("The weekly review was clear and quick."), []);
for (const bad of ["Email me at a@b.co", "See acme.com", "Call 303 555 1234", "It saved $40k", "The merger notes", "Dana liked it", "Ticket 48213"])
  assert.ok(privacyIssues(bad).length, bad);

// public pages
for (const p of ["/logbook", "/logbook/setup", "/logbook/privacy", "/logbook/terms", "/logbook/it"]) assert.equal((await req(p)).status, 200, p);
assert.equal((await req("/logbook/nope")).status, 404);
assert.match(await (await req("/logbook/it")).text(), /mailto:\?subject=/);
const sp = await (await req("/logbook/setup")).text();
assert.match(sp, /href="https:\/\/claude\.ai\/new\?q=Set%20up%20my%20Logbook"/); assert.match(sp, /aria-current="page">Set up</);
assert.match(sp, /Not sure which Claude you have\?/); assert.match(sp, /<script src="\/logbook\/copy\.js"/);
r0 = await req("/logbook/copy.js"); assert.match(r0.headers.get("Content-Type"), /javascript/); assert.match(await r0.text(), /clipboard/);
assert.match(await (await req("/logbook/it")).text(), /stays in the user&#39;s own Claude account|stays in the user's own Claude account/);

// terms: no request without agreeing; no page names the developer
const nm = mails.length;
assert.equal((await req("/logbook", { method: "POST", body: form({ email: "vic@example.com" }) })).status, 400);
assert.equal(mails.length, nm, "no notice without agreement");
for (const p of ["/logbook", "/logbook/setup", "/logbook/privacy", "/logbook/terms", "/logbook/it"]) assert.doesNotMatch(await (await req(p)).text(), /\bNate\b|Holmes/, p);

// request access: the developer is told, the same answer for repeats
let r = await req("/logbook", { method: "POST", body: form({ email: "Tess@Example.com", agree: "yes" }) });
assert.match(await r.text(), /If your address is approved/);
assert.equal(db.prepare("SELECT terms FROM accounts WHERE email='tess@example.com'").get().terms, "2026-12-20", "agreement recorded");
assert.ok(db.prepare("SELECT agreed_at FROM accounts WHERE email='tess@example.com'").get().agreed_at > 0);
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

// not approved yet: same page, no link sent
let before = mails.length;
r = await req(authq, { method: "POST", body: form({ step: "email", email: "tess@example.com" }) });
assert.match(await r.text(), /If <b>tess@example.com<\/b> is approved/);
assert.equal(mails.length, before);

// the developer signs in to admin with an emailed link and approves
assert.equal((await req("/logbook/admin")).status, 200);
r = await req("/logbook/admin", { method: "POST", headers: { Origin: O }, body: form({ step: "email", email: "admin@example.com" }) });
let ml = mlOf(r);
assert.match(r.headers.get("Set-Cookie"), /lb_ml=[^;]+; Path=\/logbook\/magic; HttpOnly; Secure; SameSite=Lax/);
assert.match(await r.text(), /http-equiv="refresh" content="3;url=\/logbook\/magic\/wait"/);
let lt = lastLink();
assert.match(mails.at(-1).subject, /sign-in link/);
// a mail scanner fetching the link (GET) signs no one in and doesn't use it up
r = await req("/logbook/magic?t=" + lt, { headers: { Cookie: ml } });
assert.match(await r.text(), /Sign in as <b>admin@example\.com<\/b> to Admin\?<\/p><form/, "same browser: one plain button");
assert.equal(r.headers.get("Set-Cookie"), null);
assert.equal((await req("/logbook/magic?t=nope")).status, 400);
assert.equal((await confirmLink(lt.slice(1))).status, 400, "wrong token refused");
r = await confirmLink(lt, ml); // same browser: signed in right away
const cookie = /lb_admin=[^;]+/.exec(r.headers.get("Set-Cookie"))[0];
assert.match(r.headers.get("Set-Cookie"), /lb_ml=; Path=\/logbook\/magic;.*Max-Age=0/);
assert.equal((await confirmLink(lt, ml)).status, 400, "link works once");
assert.match(r.headers.get("Set-Cookie"), /HttpOnly; Secure; SameSite=Strict; Max-Age=2592000/);
assert.equal((await req("/logbook/admin", { method: "POST", headers: { Cookie: cookie, Origin: "https://evil.example" }, body: form({ email: "tess@example.com", action: "approve" }) })).status, 403);
await req("/logbook/admin", { method: "POST", headers: { Cookie: cookie, Origin: O }, body: form({ email: "tess@example.com", action: "approve" }) });
assert.equal(mails.at(-1).to, "tess@example.com");
// signed in carries across the site: home and nav know the admin; others still see the request form
assert.match(r.headers.get("Set-Cookie"), /Path=\/logbook;/);
let hp = await (await req("/logbook", { headers: { Cookie: cookie } })).text();
assert.match(hp, /Open Admin/); assert.match(hp, /Admin \(signed in\)/); assert.doesNotMatch(hp, /Request access/);
assert.match(await (await req("/logbook/privacy", { headers: { Cookie: cookie } })).text(), /Admin \(signed in\)/);
hp = await (await req("/logbook", { headers: { Cookie: "lb_admin=forged" } })).text();
assert.match(hp, /Request access/); assert.doesNotMatch(hp, /signed in/);
let ap = await (await req("/logbook/admin", { headers: { Cookie: cookie } })).text();
assert.match(ap, /Waiting for your decision/); assert.match(ap, /tess@example\.com/);
// someone else can't get an admin link, but sees the same page
r = await req("/logbook/admin", { method: "POST", headers: { Origin: O }, body: form({ step: "email", email: "tess@example.com" }) });
assert.match(await r.text(), /Check your email/);
before = mails.length;
await req("/logbook/admin", { method: "POST", headers: { Origin: O }, body: form({ step: "email", email: "tess@example.com" }) });
assert.equal(mails.length, before);

// tester signs in with the link opened on another device: the first tab waits, then finishes on its own
r = await req(authq, { method: "POST", body: form({ step: "email", email: "tess@example.com" }) });
ml = mlOf(r); lt = lastLink();
const num = await shownNumber(r);
r = await req("/logbook/magic/wait", { headers: { Cookie: ml } });
assert.equal(await shownNumber(r), num, "waiting tab keeps showing the same number");
let pg = await (await req("/logbook/magic?t=" + lt)).text(); // the phone: no lb_ml cookie
assert.equal([...pg.matchAll(/name="n" value="(\d+)"/g)].length, 3);
assert.match(pg, new RegExp(`name="n" value="${num}"`));
r = await confirmLink(lt, "", num);
assert.match(await r.text(), /Go back to the window where you started/);
assert.equal(r.headers.get("Location"), null, "the other device gets no grant");
assert.equal((await req("/logbook/magic/wait", { headers: { Cookie: "lb_ml=forged" } })).status, 200, "a forged waiter just keeps waiting");
r = await req("/logbook/magic/wait", { headers: { Cookie: ml } });
assert.equal(r.status, 302);
assert.equal((await req("/logbook/magic/wait", { headers: { Cookie: ml } })).status, 200, "finishes once; then back to waiting");
assert.equal((await req("/logbook/magic/wait")).status, 400, "no cookie: start again");
const back = new URL(r.headers.get("Location"));
assert.equal(back.searchParams.get("state"), "s1");
// someone who didn't ask can't be tricked into signing in another person's tab with a wrong pick
r = await req(authq, { method: "POST", body: form({ step: "email", email: "tess@example.com" }) });
ml = mlOf(r); lt = lastLink();
const wrong = String(((+(await shownNumber(r)) - 10 + 1) % 90) + 10);
assert.match(await (await confirmLink(lt, "", wrong)).text(), /didn&#39;t match|didn't match/);
assert.equal((await confirmLink(lt, "", wrong)).status, 400, "cancelled after one wrong pick");
assert.match(await (await req("/logbook/magic/wait", { headers: { Cookie: ml } })).text(), /Check your email/, "the waiting tab never signs in");

// token: bad verifier fails, and the code then can't be reused
const tok = (o) => req("/logbook/token", { method: "POST", body: form(o) });
const grant = { grant_type: "authorization_code", code: back.searchParams.get("code"), client_id: client.client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback" };
assert.equal((await tok({ ...grant, code_verifier: "wrong" })).status, 400);
r = await req(authq, { method: "POST", body: form({ step: "email", email: "tess@example.com" }) });
r = await confirmLink(lastLink(), mlOf(r));
grant.code = new URL(r.headers.get("Location")).searchParams.get("code");
dbFails = (sql, a) => sql.startsWith("INSERT INTO tokens") && a[1] === "refresh";
await assert.rejects(tok({ ...grant, code_verifier: verifier }), /overloaded/);
dbFails = () => false; // the code survives a failed exchange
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
const mailsBefore = mails.length; // a repeated Send within 10 minutes is not sent twice
assert.match((await call("send_feedback", { text: "Setup was smooth.", confirm: true })).content[0].text, /Already sent/);
assert.equal(mails.length, mailsBefore);
assert.equal(db.prepare("SELECT COUNT(*) n FROM reports WHERE text='Setup was smooth.'").get().n, 1);
c = await call("send_usage_report", { week: "2026-W51", saved_by_type: { decision: 2, win: 5 }, topics: { Budget: 4 }, features_used: ["save"], confirm: true });
assert.match(c.content[0].text, /decision under 3, win 5/);
for (const bad of [{ week: "2026-W51", saved_by_type: { HR: 1 } }, { week: "2026-W51", topics: { Acme: 1 } }, { week: "2026-W51", entries: ["x"] }, { week: "Dec 17" }, { week: "2026-W51", comment: "Revenue fell 12%" }])
  assert.equal((await call("send_usage_report", { ...bad, confirm: true })).isError, true, JSON.stringify(bad));
let mine = (await call("show_my_data", {})).content[0].text;
assert.match(mine, /Setup was smooth/);
assert.match(mine, /Week 2026-W51/);

// nightly sweep deletes stored text a rule now catches
db.prepare("UPDATE reports SET free='Dana liked it', text='Dana liked it' WHERE kind='feedback'").run();
db.prepare("INSERT INTO accounts(email,alias,status,requested_at) VALUES('old@example.com','tester-old','pending',?)").run(Math.floor(Date.now() / 1000) - 91 * 86400);
await sweep(env);
assert.equal(db.prepare("SELECT COUNT(*) n FROM accounts WHERE email='old@example.com'").get().n, 0, "undecided requests expire");
mine = (await call("show_my_data", {})).content[0].text;
assert.doesNotMatch(mine, /Dana/);
assert.match(mine, /Week 2026-W51/);

// delete my data
await call("delete_my_data", { all: true });
assert.match((await call("show_my_data", {})).content[0].text, /Nothing you sent is stored/);
assert.match((await call("show_my_data", {})).content[0].text, /Your account: tess@example.com, tester name tester-[\w-]+, approved.*agreed to Terms 2026-12-20/);

// refresh works once; removing the account cuts access and deletes data
const rf = { grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: client.client_id };
const tokenRows = () => db.prepare("SELECT COUNT(*) n FROM tokens").get().n, rows0 = tokenRows();
dbFails = (sql, a) => sql.startsWith("INSERT INTO tokens") && a[1] === "refresh"; // fails after the delete and the first insert
await assert.rejects(tok(rf), /overloaded/);
dbFails = () => false;
assert.equal(tokenRows(), rows0, "a failed renewal changes nothing, so the retry below works");
const t2 = await (await tok(rf)).json();
assert.ok(t2.access_token);
assert.equal((await tok(rf)).status, 400, "refresh token works once");
await req("/logbook/admin", { method: "POST", headers: { Cookie: cookie, Origin: O }, body: form({ email: "tess@example.com", action: "remove" }) });
assert.equal((await req("/logbook/mcp", { method: "POST", headers: { Authorization: `Bearer ${t2.access_token}` }, body: "{}" })).status, 401);

// escaping
assert.doesNotMatch(await (await req(authq, { method: "POST", body: form({ step: "email", email: "<x>@a.io" }) })).text(), /<x>/);
// ---- Continue with Google / Microsoft ----
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const pub = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
const bad = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign"]);
env.FETCH = async () => new Response(JSON.stringify({ keys: [pub] }));
const b64u = (x) => Buffer.from(x).toString("base64url");
const jwt = async (claims, key = kp.privateKey) => { const hp = b64u(JSON.stringify({ alg: "RS256", kid: "k1" })) + "." + b64u(JSON.stringify(claims));
  return hp + "." + b64u(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(hp)))); };
const nowS = Math.floor(Date.now() / 1000);
assert.doesNotMatch(await (await req("/logbook")).text(), /Continue with|Sign in with/, "no buttons until a provider is set");
env.GOOGLE_CLIENT_ID = "gid"; env.MICROSOFT_CLIENT_ID = "mid";
assert.match(await (await req("/logbook")).text(), /sso-google.*Continue with Google.*Sign in with Microsoft/s);
assert.match(await (await req("/logbook/admin")).text(), /purpose=admin/);
assert.match(await (await req(authq)).text(), /purpose=signin&amp;q=/);
async function start(provider, purpose, extra = {}) {
  const r = await req("/logbook/sso/start?" + form({ provider, purpose, ...extra }));
  assert.equal(r.status, 302);
  const loc = new URL(r.headers.get("Location"));
  return { loc, cookie: r.headers.get("Set-Cookie").split(";")[0], state: loc.searchParams.get("state"), nonce: loc.searchParams.get("nonce") };
}
const cb = (s, id_token, cookie = s.cookie) => req("/logbook/sso/callback", { method: "POST", headers: { Cookie: cookie, Origin: "https://accounts.google.com" }, body: form({ state: s.state, id_token }) });
const g = (s, more = {}) => ({ iss: "https://accounts.google.com", aud: "gid", exp: nowS + 600, iat: nowS, nonce: s.nonce, email: "admin@example.com", email_verified: true, ...more });

let s = await start("google", "admin");
assert.equal(s.loc.origin + s.loc.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
assert.equal(s.loc.searchParams.get("response_mode"), "form_post");
assert.equal(s.loc.searchParams.get("redirect_uri"), "https://nateholmes.ai/logbook/sso/callback");
assert.equal((await req("/logbook/sso/start?provider=github&purpose=admin")).status, 400);
assert.equal((await cb(s, await jwt(g(s)), "lb_sso=other")).status, 400, "other browser refused");
for (const [label, make] of [["bad signature", (s) => jwt(g(s), bad.privateKey)], ["wrong audience", (s) => jwt(g(s, { aud: "x" }))],
  ["wrong nonce", (s) => jwt(g(s, { nonce: "x" }))], ["no nonce", (s) => jwt(g(s, { nonce: undefined }))], ["expired", (s) => jwt(g(s, { exp: nowS - 999 }))], ["wrong issuer", (s) => jwt(g(s, { iss: "https://evil.example" }))]]) {
  s = await start("google", "admin");
  assert.equal((await cb(s, await make(s))).status, 400, label);
}
s = await start("google", "admin");
assert.equal((await cb(s, await jwt(g(s, { email_verified: false })))).status, 400, "unverified email refused");
s = await start("google", "admin");
assert.equal((await cb(s, await jwt(g(s, { email: "tess@example.com" })))).status, 400, "only the developer is admin");
s = await start("google", "admin");
r = await cb(s, await jwt(g(s)));
assert.equal(r.status, 200);
const adm = r.headers.get("Set-Cookie").split(",").map((x) => x.trim()).find((x) => x.startsWith("lb_admin="));
assert.match(adm, /SameSite=Strict/);
assert.match(await (await req("/logbook/admin", { headers: { Cookie: adm.split(";")[0] } })).text(), /Feedback and reports/);
assert.equal((await cb(s, await jwt(g(s)))).status, 400, "state works once");
assert.match(await (await req("/logbook/admin", { headers: { Cookie: adm.split(";")[0] } })).text(), /Sign out/);
r = await req("/logbook/admin", { method: "POST", headers: { Cookie: adm.split(";")[0], Origin: O }, body: form({ action: "signout" }) });
assert.match(r.headers.get("Set-Cookie"), /lb_admin=;.*Max-Age=0/);
assert.match(r.headers.get("Set-Cookie"), /Path=\/logbook;.*Path=\/logbook\/admin;/, "clears the new and the old cookie");
assert.doesNotMatch(await (await req("/logbook/admin", { headers: { Cookie: adm.split(";")[0] } })).text(), /Feedback and reports/, "signed out token is dead");

// the admin pressing "Continue with Google" on the home page signs in; no request, no email
s = await start("google", "request");
before = mails.length;
r = await cb(s, await jwt(g(s, { email: "Admin@Example.com" })));
assert.match(r.headers.get("Set-Cookie"), /lb_admin=[^;]+; Path=\/logbook;/);
assert.equal(mails.length, before, "no access-request email for the admin");
assert.equal(db.prepare("SELECT count(*) n FROM accounts WHERE email='admin@example.com'").get().n, 0);
await req("/logbook", { method: "POST", body: form({ email: "admin@example.com", agree: "yes" }) });
assert.equal(mails.length, before, "form request for the admin is ignored");

// request access with Google
s = await start("google", "request");
before = mails.length;
await cb(s, await jwt(g(s, { email: "Vic@Example.com" })));
assert.equal(db.prepare("SELECT status FROM accounts WHERE email='vic@example.com'").get().status, "pending");
assert.equal(db.prepare("SELECT terms FROM accounts WHERE email='vic@example.com'").get().terms, "2026-12-20", "Continue-with request records agreement");
assert.equal(mails.length, before + 1);

// connector sign-in with Microsoft: approved address gets a code for Claude, unapproved is refused
const ms = (s, more = {}) => ({ iss: "https://login.microsoftonline.com/t1/v2.0", tid: "t1", aud: "mid", exp: nowS + 600, nonce: s.nonce, email: "uma@example.com", xms_edov: true, ...more });
const q = authq.split("?")[1];
s = await start("microsoft", "signin", { q });
assert.equal(s.loc.hostname, "login.microsoftonline.com");
r = await cb(s, await jwt(ms(s)));
assert.equal(r.status, 302);
assert.match(r.headers.get("Location"), /^https:\/\/claude\.ai\/api\/mcp\/auth_callback\?code=.+&state=s1&iss=/);
s = await start("microsoft", "signin", { q });
assert.equal((await cb(s, await jwt(ms(s, { xms_edov: undefined })))).status, 400, "unverified work email refused");
s = await start("microsoft", "signin", { q });
assert.equal((await cb(s, await jwt(ms(s, { tid: "t2" })))).status, 400, "issuer must match tenant");
s = await start("microsoft", "signin", { q });
assert.equal((await cb(s, await jwt(ms(s, { email: "vic@example.com" })))).status, 403, "pending address can't sign in");
assert.equal((await req("/logbook/sso/start?" + form({ provider: "google", purpose: "signin", q: "client_id=nope" }))).status, 400);

// connector sign-in with Claude: code flow, PKCE, ES256, client secret sent to the token endpoint
const ek = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const epub = { ...(await crypto.subtle.exportKey("jwk", ek.publicKey)), kid: "e1" };
const ejwt = async (claims) => { const hp = b64u(JSON.stringify({ alg: "ES256", kid: "e1" })) + "." + b64u(JSON.stringify(claims));
  return hp + "." + b64u(new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, ek.privateKey, new TextEncoder().encode(hp)))); };
env.CLAUDE_CLIENT_ID = "cid";
assert.doesNotMatch(await (await req("/logbook")).text(), /Continue with Claude/, "Claude hidden until its secret is set");
env.CLAUDE_CLIENT_SECRET = "csecret";
assert.match(await (await req("/logbook")).text(), /Continue with Claude/);
let sent, idt;
env.FETCH = async (url, init) => {
  if (url === "https://auth.claude.com/v1/oauth/token") { sent = JSON.parse(init.body); return new Response(JSON.stringify({ id_token: idt, access_token: "a" })); }
  return new Response(JSON.stringify({ keys: url.includes("anthropic") ? [epub] : [pub] }));
};
const cl = (s, more = {}) => ({ iss: "https://identity.anthropic.com/users", aud: "cid", sub: "p1", exp: nowS + 600, iat: nowS, nonce: s.nonce, email: "uma@example.com", email_verified: true, ...more });
const ccb = (s, extra = {}) => req("/logbook/sso/callback?" + form({ code: "c1", state: s.state, iss: "https://identity.anthropic.com/users", ...extra }), { headers: { Cookie: s.cookie } });
s = await start("claude", "signin", { q });
assert.equal(s.loc.origin + s.loc.pathname, "https://auth.claude.com/oauth/authorize");
assert.equal(s.loc.searchParams.get("response_type"), "code");
assert.equal(s.loc.searchParams.get("code_challenge"), Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s.cookie.split("=")[1]))).toString("base64url"));
idt = await ejwt(cl(s));
r = await ccb(s);
assert.equal(r.status, 302);
assert.match(r.headers.get("Location"), /^https:\/\/claude\.ai\/api\/mcp\/auth_callback\?code=/);
assert.deepEqual([sent.client_secret, sent.code, sent.code_verifier, sent.grant_type], ["csecret", "c1", s.cookie.split("=")[1], "authorization_code"]);
s = await start("claude", "signin", { q }); idt = await ejwt(cl(s));
assert.equal((await ccb(s, { iss: "https://evil.example" })).status, 400, "callback iss must be Claude's");
s = await start("claude", "signin", { q }); idt = await ejwt(cl(s, { email_verified: undefined }));
assert.equal((await ccb(s)).status, 400, "absent email_verified is unverified");
s = await start("claude", "signin", { q }); idt = await jwt(cl(s));
assert.equal((await ccb(s)).status, 400, "RS256 refused where ES256 is expected");
s = await start("claude", "admin"); idt = await ejwt(cl(s, { email: "admin@example.com" }));
r = await ccb(s);
assert.equal(r.status, 200, "admin can sign in with Claude");

// connector sign-in with LinkedIn: code flow, no PKCE, form-encoded secret, RS256, nonce may be absent
env.LINKEDIN_CLIENT_ID = "lid";
assert.doesNotMatch(await (await req("/logbook")).text(), /Sign in with LinkedIn/, "LinkedIn hidden until its secret is set");
env.LINKEDIN_CLIENT_SECRET = "lsecret";
assert.match(await (await req("/logbook")).text(), /sso-linkedin.*Sign in with LinkedIn/s);
let lsent;
env.FETCH = async (url, init) => {
  if (url === "https://www.linkedin.com/oauth/v2/accessToken") { lsent = Object.fromEntries(new URLSearchParams(init.body)); return new Response(JSON.stringify({ id_token: idt, access_token: "a" })); }
  return new Response(JSON.stringify({ keys: [pub] }));
};
const ll = (s, more = {}) => ({ iss: "https://www.linkedin.com/oauth", aud: "lid", sub: "p1", exp: nowS + 600, iat: nowS, email: "uma@example.com", email_verified: true, ...more });
const lcb = (s) => req("/logbook/sso/callback?" + form({ code: "l1", state: s.state }), { headers: { Cookie: s.cookie } });
s = await start("linkedin", "signin", { q });
assert.equal(s.loc.origin + s.loc.pathname, "https://www.linkedin.com/oauth/v2/authorization");
assert.equal(s.loc.searchParams.get("response_type"), "code");
assert.equal(s.loc.searchParams.get("code_challenge"), null);
assert.equal(s.loc.searchParams.get("scope"), "openid email");
idt = await jwt(ll(s));
r = await lcb(s);
assert.equal(r.status, 302, "no nonce in the token is accepted");
assert.match(r.headers.get("Location"), /^https:\/\/claude\.ai\/api\/mcp\/auth_callback\?code=/);
assert.deepEqual([lsent.client_secret, lsent.client_id, lsent.code, lsent.code_verifier, lsent.grant_type], ["lsecret", "lid", "l1", undefined, "authorization_code"]);
s = await start("linkedin", "signin", { q }); idt = await jwt(ll(s, { nonce: "wrong" }));
assert.equal((await lcb(s)).status, 400, "a nonce that is present must match");
s = await start("linkedin", "signin", { q }); idt = await jwt(ll(s, { nonce: s.nonce }));
assert.equal((await lcb(s)).status, 302, "a matching nonce is accepted");
s = await start("linkedin", "signin", { q }); idt = await jwt(ll(s, { email_verified: undefined }));
assert.equal((await lcb(s)).status, 400, "unverified LinkedIn email refused");
s = await start("linkedin", "signin", { q }); idt = await jwt(ll(s, { iss: "https://www.linkedin.com" }));
assert.equal((await lcb(s)).status, 400, "wrong issuer refused");
s = await start("linkedin", "signin", { q }); idt = await ejwt(ll(s));
assert.equal((await lcb(s)).status, 400, "ES256 refused where RS256 is expected");
s = await start("linkedin", "signin", { q }); idt = await jwt(ll(s));
assert.equal((await req("/logbook/sso/callback", { method: "POST", headers: { Cookie: s.cookie }, body: form({ code: "l1", state: s.state }) })).status, 400, "LinkedIn code arrives by GET only");

// delete everything: one call removes the account, its Terms record, sessions, sign-in links and reports, and ends access
const hex = async (x) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(x))).toString("hex");
db.prepare("INSERT INTO accounts(email,alias,status,requested_at,terms,agreed_at) VALUES('zed@example.com','tester-zed','approved',1,'2026-12-17',1)").run();
db.prepare("INSERT INTO tokens(hash,kind,alias,client_id,expires) VALUES(?,'access','tester-zed','',?)").run(await hex("zedtoken"), nowS + 3600);
db.prepare("INSERT INTO tokens(hash,kind,alias,client_id,expires) VALUES(?,'refresh','tester-zed','',?)").run(await hex("zedrefresh"), nowS + 3600);
db.prepare("INSERT INTO reports(id,alias,kind,text,at) VALUES('z1','tester-zed','feedback','Nice',1)").run();
db.prepare("INSERT INTO sso(state,nonce,browser,provider,purpose,ctx,expires) VALUES('zh','zed@example.com','b','email','signin','',?)").run(nowS + 600);
db.prepare("INSERT INTO sends(email,at) VALUES('zed@example.com',?)").run(nowS);
const zcall = async (name, args) => (await (await req("/logbook/mcp", { method: "POST", headers: { Authorization: "Bearer zedtoken" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
assert.match((await zcall("delete_my_data", { everything: true })).content[0].text, /Deleted everything the server held/);
for (const [tbl, col, v] of [["accounts", "email", "zed@example.com"], ["tokens", "alias", "tester-zed"], ["reports", "alias", "tester-zed"], ["sso", "nonce", "zed@example.com"], ["sends", "email", "zed@example.com"]])
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM ${tbl} WHERE ${col}=?`).get(v).n, 0, `${tbl} cleared`);
assert.equal((await req("/logbook/mcp", { method: "POST", headers: { Authorization: "Bearer zedtoken" }, body: "{}" })).status, 401, "access ends");

// hardening: body size limit, unreadable forms, unexpected errors, rate limits
const H = (path, init = {}, e = env) => handle(new Request(O + path, init), e);
r0 = await H("/logbook", { method: "POST", headers: { "Content-Length": String(70000) }, body: "x" });
assert.equal(r0.status, 413); assert.match(await r0.text(), /too large/i);
r0 = await H("/logbook", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
assert.equal(r0.status, 400); assert.match(await r0.text(), /didn&#39;t come through|didn't come through/);
r0 = await H("/logbook/token", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "x" });
assert.equal(r0.status, 400); assert.equal((await r0.json()).error, "invalid_request");
const broken = { ...env, DB: { prepare: () => { throw new Error("db down"); } } }, mailsAt = mails.length, origErr = console.error;
console.error = () => {};
r0 = await H("/logbook", { headers: { Cookie: "lb_admin=x" } }, broken);
assert.equal(r0.status, 500); assert.match(await r0.text(), /on our side/);
await H("/logbook", { headers: { Cookie: "lb_admin=x" } }, broken);
console.error = origErr;
assert.equal(mails.length, mailsAt + 1, "one error email an hour"); assert.equal(mails.at(-1).subject, "Logbook error");
let codes = [];
for (let i = 0; i < 11; i++) codes.push((await H("/logbook", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.9" }, body: form({ email: `flood${i}@example.com`, agree: "yes" }) })).status);
assert.deepEqual([codes[9], codes[10]], [200, 429], "access requests limited per address");
assert.equal((await H("/logbook", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.10" }, body: form({ email: "other@example.com", agree: "yes" }) })).status, 200, "other addresses unaffected");
assert.equal(db.prepare("SELECT COUNT(*) n FROM sends WHERE email LIKE '%203.0.113%'").get().n, 0, "addresses stored only as hashes");
r0 = await H("/logbook/copy.js"); assert.match(await r0.text(), /data-busy|dataset.busy/, "double-submit guard ships");
assert.match(await (await H("/logbook/privacy")).text(), /<script src="\/logbook\/copy\.js"/, "guard on every page");
await sweep(env); assert.equal(db.prepare("SELECT COUNT(*) n FROM sends WHERE at < ?").get(Math.floor(Date.now() / 1000) - 86400).n, 0);

console.log("logbook site and connector: all checks pass");
