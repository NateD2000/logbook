// Logbook site and connector at nateholmes.ai/logbook. GPL-3.0-or-later. See PRIVACY.md for what is kept.
import { tools, feedbackText, reportText, privacyIssues, SHOW_FIRST, TEMPLATE } from "./tools.js";
import { TERMS_VERSION, WHO, ADMIN_LINK, COPY_JS, page, home, setup, privacy, terms, itkit, signin, adminPage, esc } from "./pages.js";
import { PROVIDERS, enabled, verifyIdToken } from "./sso.js";

const BASE = "/logbook";
const ORIGIN = "https://nateholmes.ai";
const ISSUER = ORIGIN + BASE;
const RESOURCE = ISSUER + "/mcp";
const RESOURCE_META = `${ORIGIN}/.well-known/oauth-protected-resource${BASE}/mcp`;
const REDIRECT_HOSTS = ["claude.ai", "claude.com"];
const LINK_TTL = 900, SENDS_PER_HOUR = 5, AUTH_CODE_TTL = 300;
const ACCESS_TTL = 3600, REFRESH_TTL = 30 * 86400, ADMIN_TTL = 30 * 86400, APPROVE_TTL = 3 * 86400, KEEP_DAYS = 365, PENDING_DAYS = 90;

const now = () => Math.floor(Date.now() / 1000);
const rand = (n = 32) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
const html = (body, status = 200, headers = {}) => new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src https://nateholmes.ai/logbook/copy.js; form-action 'self' https://claude.ai https://claude.com; frame-ancestors 'none'", "Referrer-Policy": "same-origin", ...headers } });
const cleanEmail = (e) => { const v = String(e || "").trim().toLowerCase(); return /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(v) ? v : ""; };
const one = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).first();
const all = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;
const run = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).run();
const MAX_BODY = 64 * 1024, OUTSIDE_TIMEOUT = 8000;

// A form or JSON body that can't be read is the sender's mistake: answer 400 in plain words, not 500.
class BadInput extends Error {}
const formOf = (request) => request.formData().catch(() => { throw new BadInput("That form didn't come through. Go back and try again."); });

// Counts hits per key in a sliding window, reusing the sends table (swept after a day). IPs are stored only as hashes.
async function limited(env, key, max, windowSec) {
  const n = (await one(env, "SELECT COUNT(*) n FROM sends WHERE email=? AND at>?", key, now() - windowSec)).n;
  if (n >= max) return true;
  await run(env, "INSERT INTO sends(email,at) VALUES(?,?)", key, now());
  return false;
}
// Keyed with a Worker secret, so the database alone can't be used to guess the address back.
const ipKey = async (request, env, what) => `ip:${what}:${(await sha(`${env.NOTIFY_TO}|${request.headers.get("CF-Connecting-IP") || "none"}`)).slice(0, 32)}`;
const tooMany = (wantsJson) => wantsJson
  ? json({ error: "rate_limited", error_description: "Too many requests. Wait a few minutes and try again." }, 429, { "Retry-After": "600" })
  : html(page("Slow down", `<h1>Too many tries</h1><p>Wait a few minutes, then try again.</p><p><a href="${BASE}">Logbook home</a></p>`), 429, { "Retry-After": "600" });

// Outside calls (sign-in providers) get a time limit, and safe reads get one retry.
const withTimeout = (fetcher, url, init = {}) => fetcher(url, { ...init, signal: AbortSignal.timeout(OUTSIDE_TIMEOUT) });

async function mail(env, to, subject, text) {
  const msg = { to, from: { email: "logbook@notify.nateholmes.ai", name: "Logbook" }, subject, text };
  try { await env.EMAIL.send(msg); }
  catch { await new Promise((r) => setTimeout(r, 500)); await env.EMAIL.send(msg); } // one retry; a second failure reaches the error page and the log
}

// ---- emailed magic links (testers and admin) -------------------------------------
// The link opens a confirm page and only its POST signs in, so mail scanners that fetch links can't use it.
// It can be opened on any device: the tab that asked for it (cookie lb_ml) polls and finishes the sign-in.
// sso table rows: state = hash of the link token, nonce = email, provider = 'email' (waiting) or 'email-ok' (confirmed).
const mlCookie = (v, age) => `lb_ml=${v}; Path=${BASE}/magic; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
// Opened on another device, the link asks for the number the waiting tab shows, so a link that someone
// else asked for can't sign them in with one stray tap. The number comes from the waiting tab's secret.
const mlNumber = (browserHash) => 10 + (parseInt(browserHash.slice(0, 6), 16) % 90);
const mlBrowser = (request) => (/(?:^|;\s*)lb_ml=([^;]+)/.exec(request.headers.get("Cookie") || "") || [])[1] || "";

// Sends the link when send is true; answers the same "check your email" page either way.
async function sendLink(env, email, purpose, ctx, send) {
  const browser = rand();
  if (send) {
    const recent = await one(env, "SELECT COUNT(*) n FROM sends WHERE email=? AND at>?", email, now() - 3600);
    if (recent.n >= SENDS_PER_HOUR) return null;
    const t = rand();
    await run(env, "INSERT INTO sso(state,nonce,browser,provider,purpose,ctx,expires) VALUES(?,?,?,?,?,?,?)", await sha(t), email, await sha(browser), "email", purpose, ctx, now() + LINK_TTL);
    await run(env, "INSERT INTO sends(email,at) VALUES(?,?)", email, now());
    await mail(env, email, "Your Logbook sign-in link", `Sign in to Logbook: ${ISSUER}/magic?t=${t}\n\nIt works once, for 15 minutes. You can open it on any device. On another device it asks for the number shown in the window where you started, which then continues on its own.\n\nIf you didn't ask for it, ignore this email.`);
  }
  return html(waitPage(email, mlNumber(await sha(browser))), 200, { "Set-Cookie": mlCookie(browser, LINK_TTL) });
}
const waitPage = (email, n) => page("Check your email", `<meta http-equiv="refresh" content="3;url=${BASE}/magic/wait"><h1>Check your email</h1>
<p>If <b>${esc(email)}</b> is approved, a sign-in link is on its way. It works once, for 15 minutes.</p>
<p>Open it on this device or your phone. Keep this window open: it continues on its own once you select <b>Sign in</b>.</p>
<p>On another device, you'll be asked for this number: <b style="font-size:32px;letter-spacing:.1em">${n}</b></p>`);
const linkFail = (msg) => html(page("Sign in", `<p>${esc(msg)}</p><p><a href="${BASE}">Logbook home</a></p>`), 400);

async function finishLink(env, row) {
  await run(env, "DELETE FROM sso WHERE browser=? AND provider IN ('email','email-ok')", row.browser);
  const clear = mlCookie("", 0);
  if (row.purpose === "admin") {
    if (row.nonce !== env.NOTIFY_TO.toLowerCase()) return linkFail("That account isn't the admin.");
    const res = await adminSignedIn(env);
    res.headers.append("Set-Cookie", clear);
    return res;
  }
  const q = new URLSearchParams(row.ctx);
  const acct = await one(env, "SELECT * FROM accounts WHERE email=?", row.nonce);
  if ((await checkAuthorize(env, q)) || !acct || acct.status !== "approved") return linkFail("That sign-in isn't valid any more. Start again from Claude.");
  const res = await grantRedirect(env, q, acct.alias);
  const h = new Headers(res.headers); h.append("Set-Cookie", clear);
  return new Response(null, { status: res.status, headers: h });
}

async function magic(request, env, url) {
  if (request.method !== "POST") {
    const t = String(url.searchParams.get("t") || "");
    const row = await one(env, "SELECT purpose,nonce,browser,expires FROM sso WHERE state=? AND provider='email'", await sha(t));
    if (!row || row.expires < now()) return linkFail("That link expired or was already used. Ask for a new one.");
    const b = mlBrowser(request), here = !!b && (await sha(b)) === row.browser;
    const hidden = `<input type="hidden" name="t" value="${esc(t)}">`;
    const who = `<b>${esc(row.nonce)}</b>${row.purpose === "admin" ? " to Admin" : ""}`;
    if (here) return html(page("Sign in", `<h1>Sign in to Logbook</h1><p>Sign in as ${who}?</p><form method="post">${hidden}<p><button>Sign in</button></p></form>`));
    const n = mlNumber(row.browser), picks = new Set([n]);
    while (picks.size < 3) picks.add(10 + (crypto.getRandomValues(new Uint8Array(1))[0] % 90));
    const opts = [...picks].sort(() => crypto.getRandomValues(new Uint8Array(1))[0] - 128);
    return html(page("Sign in", `<h1>Sign in to Logbook</h1><p>Sign in as ${who}? Select the number shown in the window where you asked for this link.</p>
<form method="post">${hidden}<p>${opts.map((o) => `<button name="n" value="${o}" style="font-size:22px;min-width:84px;margin-right:8px">${o}</button>`).join("")}</p></form>
<p class="mut">Didn't ask to sign in? Close this page. Nothing happens.</p>`));
  }
  if (foreign(request)) return linkFail("Refused.");
  const f = await formOf(request);
  const h = await sha(String(f.get("t") || ""));
  const row = await one(env, "SELECT * FROM sso WHERE state=? AND provider='email'", h);
  if (!row || row.expires < now()) return linkFail("That link expired or was already used. Ask for a new one.");
  const b = mlBrowser(request);
  if (b && (await sha(b)) === row.browser) return finishLink(env, row);
  if (String(f.get("n")) !== String(mlNumber(row.browser))) { // one guess only
    await run(env, "DELETE FROM sso WHERE state=?", h);
    return linkFail("That number didn't match, so the link was cancelled. Ask for a new one.");
  }
  await run(env, "UPDATE sso SET provider='email-ok' WHERE state=?", h);
  return html(page("Sign in", `<h1>Confirmed</h1><p>Go back to the window where you started. It signs you in within a few seconds. You can close this one.</p>`));
}

async function magicWait(request, env) {
  const b = mlBrowser(request);
  if (!b) return linkFail("That sign-in expired. Start again.");
  const row = await one(env, "SELECT * FROM sso WHERE browser=? AND provider IN ('email','email-ok') ORDER BY provider DESC LIMIT 1", await sha(b));
  if (row && row.expires < now()) return linkFail("That sign-in expired. Start again.");
  if (row && row.provider === "email-ok") return finishLink(env, row);
  return html(waitPage(row ? row.nonce : "your address", mlNumber(await sha(b))));
}

// ---- OAuth 2.1 for the connector (PKCE S256, dynamic registration) -------------
const redirectOk = (u) => { try { const x = new URL(u); return x.protocol === "https:" && REDIRECT_HOSTS.includes(x.hostname); } catch { return false; } };
const serverMeta = () => ({ issuer: ISSUER, authorization_endpoint: ISSUER + "/authorize", token_endpoint: ISSUER + "/token", registration_endpoint: ISSUER + "/register",
  response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"], code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"] });

async function register(request, env) {
  if (await limited(env, await ipKey(request, env, "register"), 60, 3600)) return tooMany(true); // Claude registers from shared servers, so the limit is generous
  const body = await request.json().catch(() => ({}));
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  if (!uris.length || !uris.every(redirectOk)) return json({ error: "invalid_redirect_uri", error_description: "Only Claude may sign in here." }, 400);
  const id = "lb-" + rand(16), name = String(body.client_name || "Claude").slice(0, 80);
  await run(env, "INSERT INTO clients(id,uris,name) VALUES(?,?,?)", id, JSON.stringify(uris), name);
  return json({ client_id: id, client_id_issued_at: now(), redirect_uris: uris, client_name: name, token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] }, 201);
}

async function checkAuthorize(env, q) {
  const c = await one(env, "SELECT * FROM clients WHERE id=?", q.get("client_id") || "");
  if (!c || !JSON.parse(c.uris).includes(q.get("redirect_uri"))) return "This sign-in link isn't valid. Remove the connector and add it again.";
  if (q.get("response_type") !== "code" || q.get("code_challenge_method") !== "S256" || !q.get("code_challenge")) return "This app didn't ask for a secure sign-in.";
  return "";
}

async function authorize(request, env, url) {
  const q = url.searchParams;
  const bad = await checkAuthorize(env, q);
  if (bad) return html(page("Sign in", `<p>${esc(bad)}</p>`), 400);
  const sso = enabled(env), qs = q.toString();
  if (request.method !== "POST") return html(signin({ step: "email", sso, q: qs }));
  const f = await formOf(request);
  const email = cleanEmail(f.get("email"));
  if (!email) return html(signin({ step: "email", error: "Enter a valid email.", sso, q: qs }));
  const acct = await one(env, "SELECT * FROM accounts WHERE email=?", email);
  const approved = acct && acct.status === "approved";
  // Same answer whether or not the address is approved.
  return (await sendLink(env, email, "signin", qs, approved)) || html(signin({ step: "email", error: "Too many sign-in emails this hour. Try again later.", sso, q: qs }));
}

async function grantRedirect(env, q, alias) {
  await run(env, "UPDATE accounts SET terms=?, agreed_at=? WHERE alias=?", TERMS_VERSION, now(), alias); // signing in is agreeing to the current terms
  const code = rand();
  await run(env, "INSERT INTO grants(hash,client_id,redirect_uri,challenge,alias,expires) VALUES(?,?,?,?,?,?)",
    await sha(code), q.get("client_id"), q.get("redirect_uri"), q.get("code_challenge"), alias, now() + AUTH_CODE_TTL);
  const to = new URL(q.get("redirect_uri"));
  to.searchParams.set("code", code);
  if (q.get("state")) to.searchParams.set("state", q.get("state"));
  to.searchParams.set("iss", ISSUER);
  return Response.redirect(to.toString(), 302);
}

// useUp deletes the code or token being exchanged. One batch is one transaction, so a database error can't use it up without saving its replacement.
async function issue(env, alias, clientId, useUp) {
  const access = rand(), refresh = rand(), add = env.DB.prepare("INSERT INTO tokens(hash,kind,alias,client_id,expires) VALUES(?,?,?,?,?)");
  await env.DB.batch([useUp,
    add.bind(await sha(access), "access", alias, clientId, now() + ACCESS_TTL),
    add.bind(await sha(refresh), "refresh", alias, clientId, now() + REFRESH_TTL)]);
  return json({ access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: refresh });
}

async function token(request, env) {
  const f = await formOf(request);
  const gt = f.get("grant_type");
  if (gt === "authorization_code") {
    const h = await sha(f.get("code") || "");
    const g = await one(env, "SELECT * FROM grants WHERE hash=?", h);
    const useUp = env.DB.prepare("DELETE FROM grants WHERE hash=?").bind(h); // one use only, also when a check fails
    const refuse = async (more) => { await useUp.run(); return json({ error: "invalid_grant", ...more }, 400); };
    if (!g || g.expires < now() || g.client_id !== f.get("client_id") || g.redirect_uri !== f.get("redirect_uri")) return refuse();
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(f.get("code_verifier") || "")));
    if (challenge !== g.challenge) return refuse({ error_description: "PKCE check failed" });
    return issue(env, g.alias, g.client_id, useUp);
  }
  if (gt === "refresh_token") {
    const h = await sha(f.get("refresh_token") || "");
    const t = await one(env, "SELECT * FROM tokens WHERE hash=? AND kind='refresh'", h);
    const useUp = env.DB.prepare("DELETE FROM tokens WHERE hash=?").bind(h);
    if (!t || t.expires < now() || t.client_id !== f.get("client_id") || !(await activeAlias(env, t.alias))) { await useUp.run(); return json({ error: "invalid_grant" }, 400); }
    return issue(env, t.alias, t.client_id, useUp);
  }
  return json({ error: "unsupported_grant_type" }, 400);
}

const activeAlias = async (env, alias) => !!(await one(env, "SELECT 1 FROM accounts WHERE alias=? AND status='approved'", alias));

// ---- the connector itself ---------------------------------------------------------
async function mcp(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const t = auth.startsWith("Bearer ") ? await one(env, "SELECT * FROM tokens WHERE hash=? AND kind='access'", await sha(auth.slice(7))) : null;
  if (!t || t.expires < now() || !(await activeAlias(env, t.alias)))
    return json({ error: "invalid_token" }, 401, { "WWW-Authenticate": `Bearer resource_metadata="${RESOURCE_META}"` });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  let m;
  try { m = await request.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  if (Array.isArray(m) || typeof m !== "object" || !m) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }, 400);
  if (m.id === undefined) return new Response(null, { status: 202 });
  const ok = (result) => json({ jsonrpc: "2.0", id: m.id, result });
  if (m.method === "initialize") return ok({ protocolVersion: m.params?.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "logbook", version: "0.2.0" },
    instructions: "Logbook (an unofficial test by an independent developer, not Anthropic). Call get_logbook_skill first and follow it. The member's Logbook lives in their own Claude account; this connector never reads it. Feedback and usage reports go to the developer only after the member sees the exact text and chooses Send, and the member can see and delete them with show_my_data and delete_my_data. Private by design, not anonymous. Privacy: https://nateholmes.ai/logbook/privacy Terms: https://nateholmes.ai/logbook/terms" });
  if (m.method === "ping") return ok({});
  if (m.method === "tools/list") return ok({ tools });
  if (m.method !== "tools/call") return json({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Method not found" } });
  try { return ok({ content: [{ type: "text", text: await callTool(m.params?.name, m.params?.arguments || {}, env, t.alias) }] }); }
  catch (e) { return ok({ content: [{ type: "text", text: `Refused: ${e.message}. Nothing was sent or kept.` }], isError: true }); }
}

async function callTool(name, a, env, alias) {
  if (name === "get_logbook_skill") return `${(await env.KV.get("skill")) || "Skill not loaded yet. Tell the developer with send_feedback."}\n\nLogbook template: ${TEMPLATE}`;
  if (name === "show_my_data") {
    const day = (t) => (t ? new Date(t * 1000).toISOString().slice(0, 10) : "never");
    const acct = await one(env, "SELECT email,alias,status,requested_at,terms,agreed_at FROM accounts WHERE alias=?", alias);
    const rows = await all(env, "SELECT id,kind,text,at FROM reports WHERE alias=? ORDER BY at", alias);
    const head = acct ? `Your account: ${acct.email}, tester name ${acct.alias}, ${acct.status}, requested ${day(acct.requested_at)}, agreed to Terms ${acct.terms || "none"} on ${day(acct.agreed_at)}. Sign-in sessions are stored only as one-way hashes.` : "No account is stored for you.";
    return `${head}\n\n${rows.length ? rows.map((r) => `[${r.id}] ${r.kind}, ${day(r.at)}\n${r.text}`).join("\n\n") : "Nothing you sent is stored."}`;
  }
  if (name === "delete_my_data") {
    if (a.everything === true) {
      const acct = await one(env, "SELECT email FROM accounts WHERE alias=?", alias);
      if (acct) await decide(env, acct.email, "decline");
      return "Deleted everything the server held about you: your email address, tester name, Terms record, sign-in sessions and everything you sent. Your access has ended. To use the Logbook again, request access at " + ISSUER;
    }
    if (a.all === true) { await run(env, "DELETE FROM reports WHERE alias=?", alias); return "Deleted everything you sent. Nothing from you is left on the server."; }
    if (typeof a.id !== "string") throw new Error("pass id, all=true or everything=true");
    const r = await run(env, "DELETE FROM reports WHERE alias=? AND id=?", alias, a.id);
    return r.meta.changes ? "Deleted." : "No item with that id is stored for you.";
  }
  const build = { send_feedback: feedbackText, send_usage_report: reportText }[name];
  if (!build) throw new Error(`unknown tool ${name}`);
  const msg = build(a || {});
  if (a.confirm !== true) return `NOT SENT YET. ${SHOW_FIRST}\n\n---\n${msg.text}\n---`;
  const dup = await one(env, "SELECT id FROM reports WHERE alias=? AND text=? AND at>?", alias, msg.text, now() - 600);
  if (dup) return `Already sent (item ${dup.id}). Nothing new was sent.`; // a repeated Send in the same 10 minutes
  if (await limited(env, "sent:" + alias, 20, 86400)) throw new Error("you've sent 20 items today, the daily limit. Try again tomorrow");
  const id = rand(6);
  await run(env, "INSERT INTO reports(id,alias,kind,text,free,at) VALUES(?,?,?,?,?,?)", id, alias, msg.kind, msg.text, msg.free || "", now());
  await mail(env, env.NOTIFY_TO, `New Logbook ${msg.kind}`, `A tester sent ${msg.kind === "feedback" ? "feedback" : "a weekly usage report"}. Read it at ${ISSUER}/admin`);
  return `Sent to the developer, exactly this (item ${id}):\n\n${msg.text}\n\nThe member can see it with show_my_data and delete it with delete_my_data at any time.`;
}

// ---- public pages and access requests ------------------------------------------------
async function requestAccess(request, env) {
  if (await limited(env, await ipKey(request, env, "request"), 10, 3600)) return tooMany(false);
  const f = await formOf(request);
  const email = cleanEmail(f.get("email"));
  if (!email) return html(home({ error: "Enter a valid email.", sso: enabled(env) }), 400);
  if (f.get("agree") !== "yes") return html(home({ error: "Please confirm you're 18 or older and agree to the Terms and Privacy Policy.", sso: enabled(env) }), 400);
  await addRequest(env, email);
  return html(home({ done: true })); // same answer for new, pending and existing addresses
}

// Every path here (form checkbox, or "Continue with" under the agreement notice) is an agreement to the terms, so it's recorded.
async function addRequest(env, email) {
  if (email === env.NOTIFY_TO.toLowerCase()) return; // the admin never needs access
  const existing = await one(env, "SELECT status FROM accounts WHERE email=?", email);
  if (existing) await run(env, "UPDATE accounts SET terms=?, agreed_at=? WHERE email=?", TERMS_VERSION, now(), email);
  if (!existing) {
    await run(env, "INSERT INTO accounts(email,alias,status,requested_at,terms,agreed_at) VALUES(?,?,?,?,?,?)", email, "tester-" + rand(4).toLowerCase(), "pending", now(), TERMS_VERSION, now());
    const t = rand();
    await run(env, "INSERT INTO tokens(hash,kind,alias,client_id,expires) VALUES(?,?,?,?,?)", await sha(t), "approve", email, "", now() + APPROVE_TTL);
    await mail(env, env.NOTIFY_TO, "Logbook access request", `${email} asked for access to the Logbook demo.\n\nApprove or decline with one tap (link works once, for 3 days): ${ISSUER}/approve?t=${t}\n\nAll requests: ${ISSUER}/admin`);
  }
}

// ---- Continue with Google / Microsoft / Claude / LinkedIn (see sso.js) -------------------------------------
const SSO_TTL = 600, SSO_PURPOSES = ["admin", "request", "signin"];

async function ssoStart(request, env, url) {
  const provider = url.searchParams.get("provider"), purpose = url.searchParams.get("purpose");
  const p = PROVIDERS[provider];
  if (!p || !env[p.env] || !SSO_PURPOSES.includes(purpose)) return html(page("Sign in", "<p>That sign-in option isn't available.</p>"), 400);
  if (await limited(env, await ipKey(request, env, "sso"), 30, 3600)) return tooMany(false);
  const ctx = purpose === "signin" ? String(url.searchParams.get("q") || "") : "";
  if (purpose === "signin") { const bad = await checkAuthorize(env, new URLSearchParams(ctx)); if (bad) return html(page("Sign in", `<p>${esc(bad)}</p>`), 400); }
  const state = rand(), nonce = rand(), browser = rand();
  await run(env, "INSERT INTO sso(state,nonce,browser,provider,purpose,ctx,expires) VALUES(?,?,?,?,?,?,?)", await sha(state), await sha(nonce), await sha(browser), provider, purpose, ctx, now() + SSO_TTL);
  const to = new URL(p.auth);
  // Code flow: the browser cookie doubles as the PKCE verifier, so nothing more is stored.
  const params = !p.token ? { response_type: "id_token", response_mode: "form_post", prompt: "select_account" }
    : p.pkce ? { response_type: "code", code_challenge: b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(browser))), code_challenge_method: "S256" }
    : { response_type: "code" };
  for (const [k, v] of Object.entries({ client_id: env[p.env], redirect_uri: ISSUER + "/sso/callback", scope: "openid email", state, nonce, ...params })) to.searchParams.set(k, v);
  // SameSite=None: the provider posts back cross-site, and this cookie proves it's the same browser.
  return new Response(null, { status: 302, headers: { Location: to.toString(), "Set-Cookie": `lb_sso=${browser}; Path=${BASE}/sso; HttpOnly; Secure; SameSite=None; Max-Age=${SSO_TTL}` } });
}

async function ssoCallback(request, env) {
  const fail = (msg) => html(page("Sign in", `<p>${esc(msg)}</p><p><a href="${BASE}">Logbook home</a></p>`), 400);
  const f = request.method === "POST" ? await formOf(request) : new URL(request.url).searchParams;
  const h = await sha(String(f.get("state") || ""));
  const row = await one(env, "SELECT * FROM sso WHERE state=?", h);
  await run(env, "DELETE FROM sso WHERE state=?", h); // one use only
  if (!row || row.expires < now()) return fail("That sign-in expired. Start again.");
  const c = /(?:^|;\s*)lb_sso=([^;]+)/.exec(request.headers.get("Cookie") || "");
  if (!c || (await sha(c[1])) !== row.browser) return fail("That sign-in was started in another browser. Start again here.");
  if (f.get("error")) return fail("Sign-in was cancelled.");
  const p = PROVIDERS[row.provider];
  let claims;
  const fetcher = env.FETCH || fetch;
  try {
    let idToken = f.get("id_token");
    if (p.token) { // code flow: check the issuer where the provider sends one, then trade the code for the id_token
      if (request.method !== "GET" || (p.issuer && f.get("iss") !== p.issuer)) throw new Error("wrong flow");
      const grant = { grant_type: "authorization_code", code: f.get("code"), ...(p.pkce ? { code_verifier: c[1] } : {}), redirect_uri: ISSUER + "/sso/callback", client_id: env[p.env], client_secret: env[p.secret] };
      const res = await withTimeout(fetcher, p.token, p.form ? { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(grant).toString() }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(grant) });
      if (!res.ok) throw new Error("token exchange failed");
      idToken = (await res.json()).id_token;
    } else if (request.method !== "POST") throw new Error("wrong flow");
    claims = await verifyIdToken(idToken, row.provider, env[p.env], (u) => withTimeout(fetcher, u).catch(() => withTimeout(fetcher, u)));
  } catch { return fail("We couldn't verify that sign-in. Start again."); }
  if (claims.nonce ? (await sha(claims.nonce)) !== row.nonce : !p.nonceOptional) return fail("We couldn't verify that sign-in. Start again.");
  const email = cleanEmail(p.email(claims));
  if (!email) return fail(`Your ${p.name} account didn't share a verified email address. Use the email link instead.`);
  const clear = `lb_sso=; Path=${BASE}/sso; HttpOnly; Secure; SameSite=None; Max-Age=0`;
  const isAdmin = email === env.NOTIFY_TO.toLowerCase();
  // The admin using "Continue with" on the home page is signing in, not asking for access.
  if (row.purpose === "admin" || (row.purpose === "request" && isAdmin)) {
    if (!isAdmin) return fail("That account isn't the admin.");
    const res = await adminSignedIn(env);
    res.headers.append("Set-Cookie", clear);
    return res;
  }
  if (row.purpose === "request") { await addRequest(env, email); return html(home({ done: true })); }
  const q = new URLSearchParams(row.ctx);
  if (await checkAuthorize(env, q)) return fail("This sign-in link isn't valid. Remove the connector and add it again.");
  const acct = await one(env, "SELECT * FROM accounts WHERE email=?", email);
  if (!acct || acct.status !== "approved") return html(page("Sign in", `<p><b>${esc(email)}</b> isn't approved yet. <a href="${BASE}">Request access</a>, then try again once it's approved.</p>`), 403);
  return grantRedirect(env, q, acct.alias);
}

// ---- admin (the developer only) ----------------------------------------------------------------
// Covers the whole site so the public pages know the admin is signed in. Strict: never sent from another site.
const adminCookie = (v, age) => `lb_admin=${v}; Path=${BASE}; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const adminCookies = (request) => [...(request.headers.get("Cookie") || "").matchAll(/(?:^|;\s*)lb_admin=([^;]+)/g)].map((m) => m[1]);
async function adminSignedIn(env) {
  const s = rand();
  await run(env, "INSERT INTO tokens(hash,kind,alias,client_id,expires) VALUES(?,?,?,?,?)", await sha(s), "admin", "admin", "", now() + ADMIN_TTL);
  // A page, not a redirect: the Strict admin cookie isn't sent on a redirect that started on another site.
  const res = html(page("Admin", `<meta http-equiv="refresh" content="0;url=${BASE}/admin"><p>Signed in. <a href="${BASE}/admin">Open Admin</a></p>`));
  res.headers.append("Set-Cookie", adminCookie(s, ADMIN_TTL));
  return res;
}
async function adminSession(request, env) {
  for (const v of adminCookies(request)) {
    const t = await one(env, "SELECT expires FROM tokens WHERE hash=? AND kind='admin'", await sha(v));
    if (t && t.expires > now()) return true;
  }
  return false;
}

// Refuse cross-site posts. A missing Origin is allowed: the admin cookie is SameSite=Strict anyway.
const foreign = (request) => { const o = request.headers.get("Origin"); return !!o && o !== ORIGIN; };

async function decide(env, email, act) {
  if (act === "approve") {
    await run(env, "UPDATE accounts SET status='approved', decided_at=? WHERE email=?", now(), email);
    await mail(env, email, "You're in: Logbook demo", `Your access to the Logbook demo was approved.\n\nSet it up here: ${ISSUER}/setup\n\nWhat's kept and how it's protected: ${ISSUER}/privacy\nTerms: ${ISSUER}/terms`);
  } else {
    const a = await one(env, "SELECT alias FROM accounts WHERE email=?", email);
    if (a) {
      await run(env, "DELETE FROM reports WHERE alias=?", a.alias);
      await run(env, "DELETE FROM tokens WHERE alias=?", a.alias);
      await run(env, "DELETE FROM grants WHERE alias=?", a.alias);
      await run(env, "DELETE FROM sso WHERE provider IN ('email','email-ok') AND nonce=?", email);
      await run(env, "DELETE FROM sends WHERE email=?", email);
      await run(env, "DELETE FROM accounts WHERE email=?", email);
    }
  }
  await run(env, "DELETE FROM tokens WHERE kind='approve' AND alias=?", email);
}

// One-tap link from the request email. GET only shows the buttons (mail scanners open links); the POST acts.
async function approveLink(request, env, url) {
  if (foreign(request)) return html(page("Approve", "<p>Refused.</p>"), 403);
  const isPost = request.method === "POST";
  const f = isPost ? await formOf(request) : null;
  const t = String((isPost ? f.get("t") : url.searchParams.get("t")) || "");
  const row = t && (await one(env, "SELECT * FROM tokens WHERE hash=? AND kind='approve'", await sha(t)));
  if (!row || row.expires < now()) return html(page("Approve", `<p>This link has expired or was already used. Use <a href="${BASE}/admin">Admin</a>.</p>`), 410);
  if (!isPost) return html(page("Approve", `<p><b>${esc(row.alias)}</b> asked for access.</p>
<form method="post"><input type="hidden" name="t" value="${esc(t)}"><button name="action" value="approve">Approve</button> <button name="action" value="decline">Decline</button></form>`));
  const act = f.get("action") === "approve" ? "approve" : "decline";
  await decide(env, row.alias, act);
  return html(page("Approve", `<p>${act === "approve" ? "Approved. They've been emailed the setup steps." : "Declined and removed."} <a href="${BASE}/admin">Admin</a></p>`));
}

async function admin(request, env, url) {
  const isPost = request.method === "POST";
  if (foreign(request)) return html(page("Admin", "<p>Refused.</p>"), 403);
  const f = isPost ? await formOf(request) : null;
  if (!(await adminSession(request, env))) {
    if (!isPost) return html(adminPage({ step: "email", sso: enabled(env) }));
    const email = cleanEmail(f.get("email"));
    const isAdmin = email && email === env.NOTIFY_TO.toLowerCase();
    if (!email) return html(adminPage({ step: "email", error: "Enter a valid email.", sso: enabled(env) }));
    return (await sendLink(env, email, "admin", "", isAdmin)) || html(adminPage({ step: "email", error: "Too many sign-in emails this hour. Try again later.", sso: enabled(env) }));
  }
  if (isPost) {
    const email = cleanEmail(f.get("email")), act = f.get("action");
    if (act === "signout") {
      for (const v of adminCookies(request)) await run(env, "DELETE FROM tokens WHERE hash=? AND kind='admin'", await sha(v));
      const h = new Headers({ Location: `${BASE}/admin` });
      h.append("Set-Cookie", adminCookie("", 0));
      h.append("Set-Cookie", `lb_admin=; Path=${BASE}/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`); // sessions from before the cookie covered the whole site
      return new Response(null, { status: 303, headers: h });
    }
    if (act === "approve" && email) await decide(env, email, "approve");
    else if ((act === "decline" || act === "remove") && email) await decide(env, email, "decline");
    else if (act === "delete_report") {
      await run(env, "DELETE FROM reports WHERE id=?", String(f.get("id") || ""));
    }
    return new Response(null, { status: 303, headers: { Location: `${BASE}/admin` } });
  }
  const accounts = await all(env, "SELECT email,alias,status,requested_at,terms,agreed_at FROM accounts ORDER BY requested_at DESC");
  const reports = await all(env, "SELECT id,alias,kind,text,at FROM reports ORDER BY at DESC LIMIT 200");
  return html(adminPage({ step: "in", accounts, reports }));
}

// ---- nightly clean-up: re-check stored free text with today's rules, drop expired records --
export async function sweep(env) {
  const rows = await all(env, "SELECT id,free FROM reports WHERE free<>''");
  for (const r of rows) if (privacyIssues(r.free).length) await run(env, "DELETE FROM reports WHERE id=?", r.id);
  await run(env, "DELETE FROM reports WHERE at<?", now() - KEEP_DAYS * 86400);
  await run(env, "DELETE FROM accounts WHERE status='pending' AND requested_at<?", now() - PENDING_DAYS * 86400);
  await run(env, "DELETE FROM tokens WHERE expires<?", now());
  await run(env, "DELETE FROM grants WHERE expires<?", now());
  await run(env, "DELETE FROM sso WHERE expires<?", now());
  await run(env, "DELETE FROM sends WHERE at<?", now() - 86400);
}

export { handle };
export async function route(request, env) {
  const url = new URL(request.url);
  const p = url.pathname.replace(/\/$/, "") || "/";
  if (p === `/.well-known/oauth-protected-resource${BASE}/mcp`) return json({ resource: RESOURCE, authorization_servers: [ISSUER], bearer_methods_supported: ["header"], resource_name: "Logbook" });
  if (p === `/.well-known/oauth-authorization-server${BASE}`) return json(serverMeta());
  const me = request.method === "GET" && adminCookies(request).length > 0 && await adminSession(request, env);
  const pub = (body, status) => html(me ? body.replace(WHO, ADMIN_LINK) : body, status);
  if (p === BASE) return request.method === "POST" ? requestAccess(request, env) : pub(home({ sso: enabled(env), admin: me }));
  if (p === `${BASE}/setup`) return pub(setup());
  if (p === `${BASE}/copy.js`) return new Response(COPY_JS, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  if (p === `${BASE}/privacy`) return pub(privacy());
  if (p === `${BASE}/terms`) return pub(terms());
  if (p === `${BASE}/it`) return pub(itkit());
  if (p === `${BASE}/mcp`) return mcp(request, env);
  if (p === `${BASE}/register` && request.method === "POST") return register(request, env);
  if (p === `${BASE}/authorize`) return authorize(request, env, url);
  if (p === `${BASE}/token` && request.method === "POST") return token(request, env);
  if (p === `${BASE}/admin`) return admin(request, env, url);
  if (p === `${BASE}/approve`) return approveLink(request, env, url);
  if (p === `${BASE}/magic`) return magic(request, env, url);
  if (p === `${BASE}/magic/wait`) return magicWait(request, env);
  if (p === `${BASE}/sso/start`) return ssoStart(request, env, url);
  if (p === `${BASE}/sso/callback`) return ssoCallback(request, env);
  return pub(page("Not found", "<p>Nothing here. <a href=\"/logbook\">Logbook home</a></p>"), 404);
}

// Every request: size limit, then a readable answer and a searchable log line for anything unexpected.
async function handle(request, env) {
  const path = new URL(request.url).pathname, api = /\/(mcp|token|register)$|well-known/.test(path);
  if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) // shortcut: trusts Content-Length; chunked bodies fall back to Cloudflare's own limit
    return api ? json({ error: "too_large", error_description: "That request is too large." }, 413) : html(page("Too large", "<h1>That was too large</h1><p>Keep it under 64 KB and try again.</p>"), 413);
  try { return await route(request, env); }
  catch (e) {
    if (e instanceof BadInput) return api ? json({ error: "invalid_request", error_description: e.message }, 400) : html(page("Try again", `<h1>Try again</h1><p>${esc(e.message)}</p>`), 400);
    console.error(JSON.stringify({ level: "error", path, method: request.method, error: String(e && e.stack || e) }));
    await alertAdmin(env, path, e).catch(() => {});
    return api ? json({ error: "server_error", error_description: "Something went wrong on our side. Try again in a minute." }, 500)
      : html(page("Something went wrong", `<h1>Something went wrong</h1><p>It's on our side, not yours, and the developer has been told. Try again in a minute.</p><p><a href="${BASE}">Logbook home</a></p>`), 500);
  }
}

// Emails the developer about an unexpected error, at most once an hour. Paths only: no request bodies or personal data.
async function alertAdmin(env, path, e) {
  if (await env.KV.get("alert:error")) return;
  await env.KV.put("alert:error", "1", { expirationTtl: 3600 });
  await mail(env, env.NOTIFY_TO, "Logbook error", `An unexpected error on ${path}: ${String(e && e.message || e).slice(0, 300)}\n\nSearch Workers Logs for logbook-mcp for the details. Further errors this hour are logged but not emailed.`);
}

export default {
  fetch: (request, env) => handle(request, env),
  scheduled: (_event, env, ctx) => ctx.waitUntil(sweep(env)),
};
