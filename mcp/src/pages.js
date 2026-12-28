// HTML for nateholmes.ai/logbook. Every value from outside goes through esc().
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SOURCE = "https://github.com/NateD2000/logbook";
const CONNECTOR = "https://nateholmes.ai/logbook/mcp";
export const CONTACT = "logbook@nateholmes.ai";
const UPDATED = "December 20, 2026";
export const TERMS_VERSION = "2026-12-20"; // change with UPDATED; stored with each agreement
const mailto = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;

// Placeholder in the nav; the router swaps in ADMIN_LINK when the admin is signed in.
export const WHO = "<!--who-->", ADMIN_LINK = `<a class="me" href="/logbook/admin">Admin (signed in)</a>`;
const NAV = [["Set up", "/logbook/setup"], ["Privacy", "/logbook/privacy"], ["For IT", "/logbook/it"], ["Terms", "/logbook/terms"]];
const MARK = `<svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#14263a"/><path d="M12 46 26 30l8 7 18-19" fill="none" stroke="#d4a84b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const header = (title) => `<header class="bar"><div class="in"><a class="brand" href="/logbook">${MARK}<span>Logbook</span></a><nav aria-label="Site">${NAV.map(([t, h]) =>
  `<a href="${h}"${t === title ? ' aria-current="page"' : ""}>${t}</a>`).join("")}<a href="${SOURCE}">Source</a>${WHO}</nav></div></header>`;
export const page = (title, body, css = "", bar = true) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Logbook</title><style>
:root{--bg:#0d1b2a;--card:#14263a;--tx:#e8edf2;--mut:#9fb0c2;--ac:#d4a84b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:36px 20px 64px}h1{font-size:clamp(30px,4.2vw,40px);line-height:1.15;letter-spacing:-.02em;margin:0 0 10px}h2{font-size:22px;margin:32px 0 10px;color:var(--ac)}
a{color:var(--ac)}.bar{position:sticky;top:0;z-index:5;background:rgba(13,27,42,.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid #22384f}
@media (max-width:640px){.bar{position:static}}.bar .in{max-width:1080px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px 24px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;color:var(--tx);text-decoration:none;font-weight:800;font-size:22px;letter-spacing:-.01em}
.bar nav{display:flex;gap:4px;flex-wrap:wrap}.bar nav a{color:var(--tx);text-decoration:none;font-size:17px;font-weight:600;padding:8px 12px;border-radius:8px;opacity:.82}
.bar nav a:hover{opacity:1;background:#14263a}.bar nav a[aria-current]{opacity:1;color:var(--ac);background:rgba(212,168,75,.1)}.bar nav a.me{color:var(--ac);opacity:1;border:1px solid rgba(212,168,75,.45)}
.card{background:var(--card);border-radius:12px;padding:18px 20px;margin:14px 0}.mut{color:var(--mut);font-size:14px}
input,button,textarea{font:inherit;border-radius:8px;border:1px solid #2c4560;padding:10px 12px}input,textarea{background:#0b1622;color:var(--tx);width:100%}
button,.btn{background:var(--ac);color:#111;border:0;font-weight:600;cursor:pointer;display:inline-block;padding:10px 16px;border-radius:8px;text-decoration:none}
.sso{display:inline-flex;align-items:center;justify-content:center;gap:10px;box-sizing:border-box;min-height:40px;padding:8px 12px;border:1px solid;border-radius:8px;font:500 14px/1.4286 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;text-decoration:none;cursor:pointer}.sso svg{flex:none;width:20px;height:20px}.sso-google,.sso-google:visited{background:#fff;color:#1f1f1f;border-color:#747775;border-radius:20px;font-family:Roboto,Arial,sans-serif}.sso-google:hover{background:#f2f2f2}.sso-microsoft,.sso-microsoft:visited{background:#fff;color:#5e5e5e;border-color:#8c8c8c;border-radius:0;font-family:"Segoe UI",Arial,sans-serif;font-weight:600}.sso-microsoft:hover{background:#f3f3f3}.sso-claude,.sso-claude:visited{background:#141413;color:#faf9f5;border-color:#73726c}.sso-claude:hover{background:#262624}.sso-linkedin,.sso-linkedin:visited{background:#0a66c2;color:#fff;border-color:#0a66c2;border-radius:20px;font-weight:600}.sso-linkedin:hover{background:#004182}.sso:focus-visible{outline:2px solid #d4a84b;outline-offset:2px}
button.ghost{background:transparent;color:var(--mut);border:1px solid #2c4560}button.ghost:hover{color:var(--tx)}form.row{display:flex;gap:8px;flex-wrap:wrap}form.row input{flex:1;min-width:200px}
.err{color:#ff9b8a}code{background:#0b1622;padding:2px 6px;border-radius:6px;word-break:break-all}table{width:100%;border-collapse:collapse;font-size:14px}
td,th{text-align:left;padding:6px 8px;border-bottom:1px solid #22384f;vertical-align:top}pre{white-space:pre-wrap;margin:0;font:13px/1.45 ui-monospace,monospace}
:focus-visible{outline:3px solid var(--ac);outline-offset:3px}${css}
</style></head><body>${bar ? header(title) : ""}<main>
${body}<p class="mut" style="margin-top:40px">An unofficial test run by an independent developer, provided as is with no warranty. Not made, endorsed or supported by Anthropic. Claude is a trademark of Anthropic. <a href="/logbook/terms">Terms</a> · <a href="/logbook/privacy">Privacy</a> · Open source under GPL-3.0.</p></main><script src="/logbook/copy.js" defer></script></body></html>`;

// "Continue with ..." links. sso = [{ id, name }] for the providers that are turned on.
const LOGOS = {
  google: `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`,
  microsoft: `<svg viewBox="0 0 21 21" aria-hidden="true"><rect x="1" y="1" width="9" height="9" fill="#f25022"/><rect x="11" y="1" width="9" height="9" fill="#7fba00"/><rect x="1" y="11" width="9" height="9" fill="#00a4ef"/><rect x="11" y="11" width="9" height="9" fill="#ffb900"/></svg>`,
  claude: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#D97757" d="M11.376 24L10.776 23.544L10.44 22.8L10.776 21.312L11.16 19.392L11.472 17.856L11.76 15.96L11.928 15.336L11.904 15.288L11.784 15.312L10.344 17.28L8.16 20.232L6.432 22.056L6.024 22.224L5.304 21.864L5.376 21.192L5.784 20.616L8.16 17.568L9.6 15.672L10.536 14.592L10.512 14.448H10.464L4.128 18.576L3 18.72L2.496 18.264L2.568 17.52L2.808 17.28L4.704 15.96L9.432 13.32L9.504 13.08L9.432 12.96H9.192L8.4 12.912L5.712 12.84L3.384 12.744L1.104 12.624L0.528 12.504L0 11.784L0.048 11.424L0.528 11.112L1.224 11.16L2.736 11.28L5.016 11.424L6.672 11.52L9.12 11.784H9.504L9.552 11.616L9.432 11.52L9.336 11.424L6.96 9.84L4.416 8.16L3.072 7.176L2.352 6.672L1.992 6.216L1.848 5.208L2.496 4.488L3.384 4.56L3.6 4.608L4.488 5.304L6.384 6.768L8.88 8.616L9.24 8.904L9.408 8.808V8.736L9.24 8.472L7.896 6.024L6.456 3.528L5.808 2.496L5.64 1.872C5.576 1.656 5.544 1.416 5.544 1.152L6.288 0.144001L6.696 0L7.704 0.144001L8.112 0.504001L8.736 1.92L9.72 4.152L11.28 7.176L11.736 8.088L11.976 8.904L12.072 9.168H12.24V9.024L12.36 7.296L12.6 5.208L12.84 2.52L12.912 1.752L13.296 0.840001L14.04 0.360001L14.616 0.624001L15.096 1.32L15.024 1.752L14.76 3.6L14.184 6.504L13.824 8.472H14.04L14.28 8.208L15.264 6.912L16.92 4.848L17.64 4.032L18.504 3.12L19.056 2.688H20.088L20.832 3.816L20.496 4.992L19.44 6.336L18.552 7.464L17.28 9.168L16.512 10.536L16.584 10.632H16.752L19.608 10.008L21.168 9.744L22.992 9.432L23.832 9.816L23.928 10.2L23.592 11.016L21.624 11.496L19.32 11.952L15.888 12.768L15.84 12.792L15.888 12.864L17.424 13.008L18.096 13.056H19.728L22.752 13.272L23.544 13.8L24 14.424L23.928 14.928L22.704 15.528L21.072 15.144L17.232 14.232L15.936 13.92H15.744V14.016L16.848 15.096L18.84 16.896L21.36 19.224L21.48 19.8L21.168 20.28L20.832 20.232L18.624 18.552L17.76 17.808L15.84 16.2H15.72V16.368L16.152 17.016L18.504 20.544L18.624 21.624L18.456 21.96L17.832 22.176L17.184 22.056L15.792 20.136L14.376 17.952L13.224 16.008L13.104 16.104L12.408 23.352L12.096 23.712L11.376 24Z"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`,
};
// Each provider's own button design (Google and Microsoft branding guides, Anthropic's Claude button guide, LinkedIn's Sign In button).
const ssoButtons = (sso = [], purpose, q = "") => sso.length ? `<p class="row" style="display:flex;gap:8px;flex-wrap:wrap">${sso.map((p) =>
  `<a class="sso sso-${p.id}" href="/logbook/sso/start?${esc(new URLSearchParams({ provider: p.id, purpose, ...(q ? { q } : {}) }))}">${LOGOS[p.id] || ""}${p.id === "microsoft" || p.id === "linkedin" ? `Sign in with ${esc(p.name)}` : `Continue with ${esc(p.name)}`}</a>`).join("")}</p><p class="mut">Or use your email:</p>` : "";

export const home = ({ error, done, sso, admin }) => page("Logbook", `
<h1>Logbook</h1><p>A running record of your commitments, decisions, deadlines and wins, kept inside your own Claude account. Claude offers to save things as they come up in any chat, or saves the low-risk ones for you if you turn that on. It reminds you of what applies before you plan or decide and runs a short weekly review.</p>
<div class="card"><b>Your Logbook stays yours.</b> It lives in your Claude account. This site and its developer can't read it. The connector only hands Claude the instructions and the blank template. <a href="/logbook/privacy">What's kept, exactly</a></div>
${admin ? `<div class="card"><b>You're signed in as the admin.</b> Testers see the request form here. <p style="margin:12px 0 0"><a class="btn" href="/logbook/admin">Open Admin</a></p></div>` : `<h2>Request access</h2>${done ? `<div class="card">Thanks. If your address is approved, you'll get an email with setup steps.</div>` : `
<p class="mut">It's a small test. The developer approves each tester. Requesting access means you're 18 or older and agree to the <a href="/logbook/terms">Terms</a> and <a href="/logbook/privacy">Privacy Policy</a>.</p>
${ssoButtons(sso, "request")}<form class="row" method="post" action="/logbook"><input type="email" name="email" placeholder="you@example.com" required autocomplete="email" aria-label="Email"><button>Request access</button>
<label class="mut" style="flex-basis:100%"><input type="checkbox" name="agree" value="yes" required style="width:auto;flex:none;min-width:0;margin-right:6px"> I'm 18 or older and agree to the <a href="/logbook/terms">Terms</a> and <a href="/logbook/privacy">Privacy Policy</a>.</label></form>
${error ? `<p class="err">${esc(error)}</p>` : ""}
<p class="mut">Using it at work? Check with your company first. <a href="/logbook/it">The IT kit</a> has everything your Claude admin needs.</p>`}`}`);

// One-tap links into Claude. claude.ai/new?q= fills the message box; it never sends on its own.
const ask = (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`;
const copy = (v, label = "Copy") => `<span class="copy"><code>${esc(v)}</code><button type="button" class="ghost sm" data-copy="${esc(v)}">${label}</button></span>`;
const SETUP_CSS = `main{max-width:1080px}.lede{font-size:19px;color:var(--mut);margin:0 0 8px}
.step{display:flex;align-items:center;gap:14px;margin:40px 0 6px}.step b{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:var(--ac);color:#111;font-size:19px}.step h2{margin:0;color:var(--tx);font-size:26px}
.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px;margin-top:16px}
.plan{background:var(--card);border:1px solid #22384f;border-radius:16px;padding:22px;display:flex;flex-direction:column;gap:12px}.plan:target,.plan:focus-within{border-color:rgba(212,168,75,.6)}
.plan h3{margin:0;font-size:24px;line-height:1.2;letter-spacing:-.01em}.plan .who{margin:0;color:var(--mut);font-size:15px}.plan ol{margin:0;padding-left:20px}.plan li{margin:0 0 10px}
.btn.big{font-size:17px;padding:13px 20px;text-align:center}.btn.alt{background:transparent;color:var(--tx);border:1px solid #2c4560}
.copy{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px}.copy code{display:block;width:100%;user-select:all;font-size:13px;padding:8px 10px}button.sm{padding:6px 12px;font-size:14px}
details.help{margin-top:auto;border-top:1px solid #22384f;padding-top:12px;font-size:15px}details.help summary{cursor:pointer;color:var(--ac);font-weight:600}details.help p{margin:8px 0 0;color:var(--mut)}
.go{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}.tip{color:var(--mut);font-size:15px}`;
const WHICH = `<p>Open <a href="https://claude.ai" target="_blank" rel="noopener">claude.ai</a> and look at the bottom-left corner, under your name. It says <b>Free</b>, <b>Pro</b>, <b>Max</b> or <b>Ultra</b> for a personal plan, or shows your organization's name for <b>Team</b> or <b>Enterprise</b>. Your company pays for it? It's almost always Team or Enterprise.</p>`;

export const setup = () => page("Set up", `
<h1>Set up your Logbook</h1><p class="lede">Three steps, about five minutes. You need an approved email address.</p>

<div class="step"><b>1</b><h2>Add the Logbook to Claude</h2></div><p class="tip">Pick the Claude you use.</p>
<div class="plans">
<section class="plan" id="personal"><h3>Claude Pro or Max</h3><p class="who">Also Free and Ultra. A personal plan you pay for yourself.</p>
<ol><li>Copy the Logbook address.${copy(CONNECTOR)}</li>
<li>Open your connectors, select <b>Add</b>, then <b>Add custom connector</b>. Paste the address and select <b>Add</b>.</li>
<li>Select <b>Connect</b> and sign in (step 2).</li></ol>
<a class="btn big" href="https://claude.ai/customize/connectors" target="_blank" rel="noopener">Open my Claude connectors</a>
<details class="help"><summary>Not sure which Claude you have?</summary>${WHICH}</details></section>

<section class="plan" id="work"><h3>Claude Team or Enterprise</h3><p class="who">Your company's Claude. Claude only lets an Owner add a custom connector, once for everyone.</p>
<ol><li>Send your Claude admin the IT kit. It has the request email ready to go.</li>
<li>Once it's added, open your connectors, find <b>Logbook</b> and select <b>Connect</b>. Everyone signs in separately; nothing is shared.</li></ol>
<a class="btn big" href="/logbook/it">Get the IT kit for my admin</a>
<a class="btn big alt" href="https://claude.ai/customize/connectors" target="_blank" rel="noopener">It's added: open my connectors</a>
<p class="tip">You're the Owner? <a href="https://claude.ai/admin-settings/connectors" target="_blank" rel="noopener">Open Organization connectors</a>, select <b>Add</b>, <b>Custom</b>, <b>Web</b>, and paste the address above.</p>
<details class="help"><summary>Not sure which Claude you have?</summary>${WHICH}</details></section>

<section class="plan" id="code"><h3>Claude Code</h3><p class="who">You use Claude in a terminal. Works on any plan unless your admin has locked it.</p>
<ol><li>Copy this and run it in your terminal.${copy(`claude mcp add --transport http logbook ${CONNECTOR}`)}</li>
<li>Your Logbook itself still lives on claude.ai, so use step 3 there.</li></ol>
<details class="help"><summary>Not sure which Claude you have?</summary>${WHICH}<p>Claude Code is the command-line tool. If you've never typed <code>claude</code> in a terminal, pick one of the other two.</p></details></section>
</div>

<div class="step"><b>2</b><h2>Sign in</h2></div>
<p>Claude opens a Logbook sign-in page. Select one of the <b>Continue with</b> buttons, or use your email and the sign-in link we send. No password.</p>

<div class="step"><b>3</b><h2>Start your Logbook</h2></div>
<p>One tap opens a new Claude chat with the request filled in. Press send. Claude asks a few questions, makes your Logbook in your account, and gives you one line to paste into your Claude preferences.</p>
<div class="go"><a class="btn big" href="${ask("Set up my Logbook")}" target="_blank" rel="noopener">Start in Claude</a><a class="btn big alt" href="claude://claude.ai/new?q=${encodeURIComponent("Set up my Logbook")}">Open in the Claude app</a></div>
<p class="tip">Or type <b>"Set up my Logbook"</b> in any new chat.</p>

<h2>Feedback and your data</h2>
<p>Each button opens Claude with the request filled in. Nothing is sent until you press send, and Claude shows you the exact text first.</p>
<div class="go"><a class="btn alt" href="${ask("Send Logbook feedback")}" target="_blank" rel="noopener">Send feedback</a><a class="btn alt" href="${ask("Show my Logbook data")}" target="_blank" rel="noopener">Show my data</a><a class="btn alt" href="${ask("Delete all my Logbook data")}" target="_blank" rel="noopener">Delete all my data</a></div>
<p class="tip">Deleting removes everything the server holds and ends your access. To wipe the Logbook itself, open it, then <b>Settings</b>, <b>Delete all my data</b>.</p>`, SETUP_CSS);

const KEPT = `<table><tr><th>What</th><th>Why</th><th>How long</th></tr>
<tr><td>Your email address, a random tester name, whether you're approved, and which version of the Terms you agreed to and when</td><td>To let you sign in, and to record your agreement</td><td>Until you or the developer remove your access. Requests not decided within 90 days are deleted</td></tr>
<tr><td>Sign-in links and session tokens, stored only as one-way hashes, with your email while a link is unused</td><td>To keep you signed in</td><td>Links 15 minutes. Tokens 1 hour, refresh 30 days</td></tr>
<tr><td>If you sign in with Google, Microsoft, Claude or LinkedIn: only your verified email address from them. No profile, contacts or other data is requested</td><td>To match you to your approved address</td><td>Not stored beyond your email above</td></tr>
<tr><td>The times sign-in links were sent to your address</td><td>To limit links to 5 an hour</td><td>24 hours</td></tr>
<tr><td>A count of recent requests from your network address, stored only as a one-way hash, never the address itself</td><td>To limit access requests, sign-in starts and sends, so the service can't be flooded</td><td>24 hours</td></tr>
<tr><td>Feedback and weekly usage reports <b>you chose to send</b>, word for word, under your random tester name</td><td>So the developer can improve the Logbook</td><td>Until you delete them, at most 365 days</td></tr></table>`;

export const privacy = () => page("Privacy", `
<h1>What's collected, where, and how it's protected</h1>
<p class="mut">Last updated ${UPDATED}.</p>
<p>This policy covers the Logbook site and connector at nateholmes.ai/logbook (the "service"), run by an independent developer (the "developer", "we"). Private by design, not anonymous: the developer approves every tester, so knows who they are.</p>
<h2>Never collected</h2><div class="card">Your Logbook entries, your chats, names of people, companies or projects, tags, files, anything marked Private. Your Logbook is a Claude artifact in your own account. This connector has no way to read it, and no tool that asks for it.</div>
<h2>Kept on this server</h2>${KEPT}
<p class="mut">Stored in a Cloudflare D1 database on the developer's Cloudflare account. Served over HTTPS only. No ads, no analytics, no tracking cookies. Only three cookies are used, all for signing in: one that lasts 10 minutes while you Continue with Google, Microsoft, Claude or LinkedIn, one that lasts 15 minutes while you wait for an emailed sign-in link, both to check the sign-in finishes in the same browser, and the developer's own admin sign-in.</p>
<h2>Checks on everything you send</h2><ol>
<li><b>Fixed lists.</b> Usage reports are counts from fixed lists: entry kinds, features used, and generic topics (Hiring, Budget, Operations and so on). The server refuses any other field or value. Counts of 1 or 2 show as "under 3".</li>
<li><b>Free text is checked twice.</b> Claude removes names, numbers and confidential matters before showing you the text. Then the server refuses text with an email address, web address, phone or long number, money amount, a sensitive word (such as merger, salary or lawsuit) or a capitalized name. Refused text is never stored.</li>
<li><b>You see it first.</b> Nothing is sent until you've read the exact text and said Send.</li>
<li><b>Nightly re-check.</b> Each night, stored text is checked again with the current rules, and anything that fails is deleted.</li></ol>
<h2>How it's used</h2><p>Only to let you sign in, to email you sign-in links and access decisions, and to improve the Logbook from what you chose to send. Never sold, rented or shared for advertising. No profiling and no automated decisions about you.</p>
<h2>Who can see it</h2><p>Only the developer, after signing in with a link sent to the developer's email. The developer gets an email when a request or report arrives, with no report contents.</p>
<h2>Service providers</h2><p>Cloudflare hosts the service, stores the data and sends its emails, under its own privacy terms. If you choose Continue with Google, Microsoft, Claude or LinkedIn, that company confirms your email address under its own privacy terms. Claude, made by Anthropic, connects to the service when you use the connector. Your chats and your Logbook are governed by your agreement with Anthropic, not this policy. We disclose data to others only if the law requires it.</p>
<h2>Security</h2><p>HTTPS only. Sign-in links and tokens are stored only as one-way hashes. Approved emails only, with a limit on how many links are sent. No system is perfectly secure. If a breach affects your data, we'll tell you as the law requires.</p>
<h2>Your choices and rights</h2><p>In Claude: "show my Logbook data" lists everything the server holds from you, word for word. "Delete all my Logbook data" removes all of it for good, including your email address and Terms record, and ends your access. Your Logbook itself lives in your Claude account: its <b>Settings</b>, <b>Delete all my data</b> wipes every entry, setting and shared copy in one step. For any other privacy request, email ${mailto}. We answer within 30 days. If your access is removed, everything you sent is deleted with it.</p>
<h2>Children</h2><p>The service is for people 18 and older. We don't knowingly collect data from anyone younger. If you think we have, email us and we'll delete it.</p>
<h2>Do Not Track and location</h2><p>The service doesn't track you across sites, so browser Do Not Track signals change nothing here. The service is run from the United States and meant for testers there. Cloudflare may process data in other countries.</p>
<h2>Changes</h2><p>We'll post any change here with a new date, and email approved testers before a change that collects more or uses data in a new way.</p>
<h2>Contact</h2><p>${mailto}</p>
<h2>Check it yourself</h2><p>All the code is open source under GPL-3.0: <a href="${SOURCE}">${SOURCE}</a>. The server code is in <code>mcp/src</code>. The checks are in <code>tools.js</code>.</p>`);

// The complete list of what the server holds. Keep it in step with schema.sql and tools.js (reportText, feedbackText).
export const SERVER_HOLDS = [
  "Access record: email address, a random tester name, approval status, request and approval dates, and the Terms version agreed to and when.",
  "Sign-in security: one-time sign-in links and session tokens, stored only as one-way hashes and expiring within 15 minutes to 30 days, plus the times links were sent and one-way hashes of recent requesters' network addresses (kept 24 hours, for rate limits).",
  "Weekly usage report, only if the user chooses to send one: the week; how many entries were saved of each kind (commitment, decision, deadline and so on); counts by generic topic from a fixed list of 9 (Hiring, Budget, Operations, Strategy, Board, Customers, Projects, Communications, Other); which app features were used, worked or had trouble, from a fixed list; an error count; and an optional short comment. Counts of 1 or 2 show as \"under 3\". Kept at most 365 days.",
  "Feedback, only if the user chooses to send it: the words they typed, after Claude and the server have checked them. Kept at most 365 days.",
];

const IT_EMAIL = `Hi,

I'd like to try Logbook, a free open-source tool that helps Claude keep track of my commitments, decisions and deadlines. Could you review it and, if it's OK, add its connector for me? Everything you need to review it is here: https://nateholmes.ai/logbook/it

What it is: a Claude artifact that lives in my own Claude account, plus a remote MCP connector that gives Claude the setup instructions and a blank template. The connector cannot read my Logbook or my chats.

All Logbook data stays in my own Claude account: every entry, tag, setting and chat. The only things the Logbook server holds are:
${SERVER_HOLDS.map((x, i) => `${i + 1}. ${x}`).join("\n")}
No entries, names, company details or confidential matters are ever included. It's private by design.

Checks on both ends:
- On my side, Claude strips names, numbers and anything confidential, and shows me the exact text. Nothing is sent until I've read it and said Send.
- On the server side, anything outside the fixed categories is refused, as is free text with names, email or web addresses, numbers, money amounts or sensitive words. Refused text is never stored, and stored text is re-checked every night.
- I can see everything the server holds about me, word for word, and delete all of it at any time with one request in Claude. The Logbook's own Delete all my data button wipes every entry and setting in one step.

Connector URL: ${CONNECTOR}
Sign-in: OAuth 2.1 with PKCE and dynamic client registration. Approved emails only, by Google, Microsoft, Claude or LinkedIn sign-in or an emailed one-time sign-in link.
Privacy details: https://nateholmes.ai/logbook/privacy
Source code (GPL-3.0): ${SOURCE}

To add it on Team or Enterprise: Organization settings, Connectors, Add, Custom, Web, then paste the URL.

Thanks!`;

export const itkit = () => page("For IT", `
<h1>IT kit</h1><p>Everything a Claude admin or security reviewer needs to approve the Logbook.</p>
<div class="card"><a class="btn" href="mailto:?subject=${encodeURIComponent("Request: add the Logbook connector to Claude")}&body=${encodeURIComponent(IT_EMAIL)}">Draft the email to my Claude admin</a>
<p class="mut">Opens your email app with the request below filled in. Add your admin's address and send.</p><pre>${esc(IT_EMAIL)}</pre></div>
<h2>Summary</h2><table>
<tr><td>What it is</td><td>A Claude artifact in the user's own account, plus a remote MCP connector that delivers the instructions (skill) and the template link</td></tr>
<tr><td>Connector URL</td><td><code>${CONNECTOR}</code></td></tr>
<tr><td>Hosting</td><td>A Cloudflare Worker with a Cloudflare D1 database, on the developer's Cloudflare account. HTTPS on port 443</td></tr>
<tr><td>Authentication</td><td>OAuth 2.1, PKCE S256 required, dynamic client registration limited to claude.ai and claude.com redirects. Sign in with Google, Microsoft, Claude or LinkedIn (OpenID Connect, signed ID token checked on the server, verified email only; Claude uses the code flow with PKCE and a client secret kept as a Worker secret), or an emailed one-time sign-in link (15 minutes, 5 an hour; the link opens a confirm page and only its POST signs in, so mail scanners can't use it). Tokens and links stored as SHA-256 hashes. Access 1 hour, refresh 30 days, one use each</td></tr>
<tr><td>Access</td><td>Only addresses the developer approves. Removing a user deletes their tokens and everything they sent</td></tr>
<tr><td>Tools</td><td><code>get_logbook_skill</code>, <code>send_feedback</code>, <code>send_usage_report</code>, <code>show_my_data</code>, <code>delete_my_data</code>. No tool reads or receives Logbook contents</td></tr>
<tr><td>Data kept</td><td>All Logbook data stays in the user's own Claude account. The server holds only:<ol>${SERVER_HOLDS.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>Cloudflare, the host, also handles standard request data such as IP addresses to serve and protect the site.</td></tr>
<tr><td>Outbound data</td><td>Only feedback and usage counts the user reviewed and approved, checked by the server for names, numbers, money, addresses and sensitive words</td></tr>
<tr><td>Source</td><td><a href="${SOURCE}">${SOURCE}</a>, GPL-3.0</td></tr></table>
<h2>Data kept</h2>${KEPT}
<h2>Adding it</h2><p><b>Team and Enterprise:</b> an Owner (or, on Enterprise, a custom role with access to manage connectors) opens <a href="https://claude.ai/admin-settings/connectors">Organization settings, Connectors</a>, selects Add, Custom, Web, pastes the URL, then Continue and Add. Members then connect it themselves from their Connectors page.</p>
<p><b>Claude Code:</b> users can add it themselves with <code>claude mcp add --transport http logbook ${CONNECTOR}</code>, unless your managed settings restrict MCP servers.</p>
<p><b>Pro and Max:</b> the user adds it under <a href="https://claude.ai/customize/connectors">Connectors</a>, <b>+ Add</b>, <b>Add custom connector</b>.</p>
<p class="mut">Claude connects to remote connectors from Anthropic's cloud, not from the user's device. Anthropic documents this in <a href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp">Get started with custom connectors</a>.</p>
<h2>Questions</h2><p>Email ${mailto}, or read the code. <a href="/logbook/privacy">Privacy details</a> · <a href="/logbook/terms">Terms</a></p>`);

export const terms = () => page("Terms", `
<h1>Terms of use</h1><p class="mut">Last updated ${UPDATED}.</p>
<p>These terms cover the Logbook site and connector at nateholmes.ai/logbook (the "service"), run by an independent developer (the "developer", "we"). By requesting access, signing in or using the connector, you agree to them. If you don't agree, don't use the service.</p>
<h2>1. A free test</h2><p>The service is a free, unofficial test. It may change, break, lose data or stop at any time, with or without notice. Access is by invitation and can be removed at any time. You must be 18 or older.</p>
<h2>2. Your Logbook and your work</h2><p>Your Logbook lives in your own Claude account. You decide what goes in it and you're responsible for it. Follow your employer's rules on AI tools and confidential information, and get your company's OK before using the Logbook for work. Don't record anything you aren't allowed to keep or share, including other people's personal, health, HR or legal details, unless you have the right to. The Logbook is a personal memory aid. It isn't a system of record, and it isn't legal, HR, medical, financial or other professional advice. Check anything that matters before you rely on it.</p>
<h2>3. Claude and Anthropic</h2><p>The service works with Claude, a product of Anthropic. It isn't made, endorsed or supported by Anthropic. Your use of Claude, including your chats and your Logbook artifact, is governed by your agreement with Anthropic. Claude can make mistakes, and we aren't responsible for what it writes, saves or misses.</p>
<h2>4. Acceptable use</h2><p>Don't misuse the service: no attempts to break in, overload it, get around its limits or privacy checks, sign in as someone else, or use it for anything unlawful.</p>
<h2>5. Feedback</h2><p>If you send feedback, you let the developer use it to improve the Logbook, without owing you anything. What's kept, and how you delete it, is in the <a href="/logbook/privacy">Privacy Policy</a>.</p>
<h2>6. Open source</h2><p>The code is licensed under GPL-3.0. That license, not these terms, governs your use of the code itself.</p>
<h2>7. No warranty</h2><p>THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE", WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY AND NON-INFRINGEMENT. WE DON'T PROMISE IT WILL BE AVAILABLE, SECURE OR ERROR-FREE, OR THAT DATA WON'T BE LOST.</p>
<h2>8. Limit of liability</h2><p>TO THE FULLEST EXTENT THE LAW ALLOWS, THE DEVELOPER ISN'T LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR LOST DATA, PROFITS, OPPORTUNITIES OR REPUTATION, ARISING FROM THE SERVICE OR THE LOGBOOK, EVEN IF TOLD THEY WERE POSSIBLE. THE DEVELOPER'S TOTAL LIABILITY FOR ALL CLAIMS IS LIMITED TO US$50. Some places don't allow these limits, so they apply only as far as the law allows.</p>
<h2>9. Your responsibility</h2><p>To the extent the law allows, you'll cover the developer's losses and reasonable costs from claims by others that arise from what you put in your Logbook or your breach of these terms.</p>
<h2>10. Law and changes</h2><p>Colorado law governs these terms, without regard to conflict-of-law rules, and courts in Colorado decide any dispute. If part of these terms can't be enforced, the rest still applies. We may update these terms by posting a new version here with a new date. Using the service after that means you accept them.</p>
<h2>11. Contact</h2><p>${mailto}</p>`);

export function signin({ error = "", sso, q = "" }) {
  const body = `${ssoButtons(sso, "signin", q)}<p>Or enter your approved email and we'll send you a sign-in link.</p><form method="post"><input type="hidden" name="step" value="email">
       <input type="email" name="email" required autocomplete="email" aria-label="Email" placeholder="you@example.com"><p><button>Email me a link</button></p></form>
       <p class="mut">Not approved yet? <a href="/logbook">Request access</a>. Signing in means you agree to the <a href="/logbook/terms">Terms</a> and <a href="/logbook/privacy">Privacy Policy</a>.</p>`;
  return page("Sign in", `<h1>Sign in to Logbook</h1>${error ? `<p class="err">${esc(error)}</p>` : ""}${body}`);
}

// Admin only: wider, denser layout in the site's colours. No scripts (the page's CSP blocks them).
const ADMIN_CSS = `main{max-width:1080px}
.kick{font:600 13px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--ac)}
.top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:24px}
.top h1{font-size:clamp(32px,4.4vw,44px);font-weight:800;letter-spacing:-.025em;line-height:1.1;margin:10px 0 6px}.top p{margin:0;color:var(--mut);font-size:17px}
.who{display:flex;align-items:center;gap:12px;color:var(--mut);font-size:15px}
.figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:14px;margin:8px 0 8px}
.fig{display:block;background:var(--card);border:1px solid #22384f;border-radius:16px;padding:18px 20px;color:var(--tx);text-decoration:none;transition:border-color .2s}
.fig:hover{border-color:rgba(212,168,75,.55)}.fig b{display:block;font-size:40px;font-weight:800;letter-spacing:-.03em;line-height:1.05}.fig span{display:block;color:var(--mut);font-size:15px;margin-top:6px}
.fig.hot{border-color:rgba(212,168,75,.5);background:linear-gradient(180deg,rgba(212,168,75,.12),var(--card))}.fig.hot b{color:var(--ac)}
section{margin-top:40px}section h2{font-size:26px;color:var(--tx);margin:0 0 4px;letter-spacing:-.015em}.sub{color:var(--mut);margin:0 0 14px;font-size:15px}
.box{background:var(--card);border:1px solid #22384f;border-radius:16px}
.req{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:18px 20px;margin:12px 0;border-color:rgba(212,168,75,.45)}
.req .em{font-size:19px;font-weight:700;word-break:break-all}.req .meta{color:var(--mut);font-size:14px;margin-top:4px}.acts{display:flex;gap:8px;flex-wrap:wrap}
.pill{display:inline-block;font:600 12px/1 system-ui,sans-serif;padding:6px 10px;border-radius:99px;border:1px solid #2c4560;color:var(--mut);white-space:nowrap}
.pill.ok{color:#f0d28a;background:rgba(212,168,75,.12);border-color:rgba(212,168,75,.4)}.pill.warn{color:#ff9b8a;border-color:rgba(255,155,138,.45);background:rgba(255,155,138,.08)}
.alias{font:500 13px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--mut)}
.rows{padding:4px 0}.row{display:grid;grid-template-columns:minmax(0,2.2fr) 1fr .7fr 1.4fr 1.3fr;gap:12px;align-items:center;padding:14px 20px;border-top:1px solid #22384f}
.row:first-child{border-top:0}.row.head{font:600 12px/1 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--mut);padding-top:16px;padding-bottom:10px}
.row .em{font-weight:600;word-break:break-all}.row .when{color:var(--mut);font-size:14px}
details{position:relative}summary{list-style:none;cursor:pointer;display:inline-block;color:var(--mut);border:1px solid #2c4560;border-radius:8px;padding:8px 14px;font-weight:600;font-size:14px}summary::-webkit-details-marker{display:none}
details[open] summary{color:var(--tx)}.confirm{margin-top:10px;padding:12px;border-radius:10px;background:rgba(255,155,138,.08);border:1px solid rgba(255,155,138,.35);font-size:14px}
button.bad{background:#ff9b8a;color:#1a0d0a}button.sm{padding:8px 14px;font-size:14px}
.rep{padding:18px 20px;margin:12px 0}.rep header{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}.rep header .when{color:var(--mut);font-size:14px;margin-right:auto}
.rep pre{font-size:14px;line-height:1.55;background:#0b1622;border-radius:10px;padding:12px 14px}
.empty{padding:22px 20px;color:var(--mut)}
@media (max-width:760px){.row.head{display:none}.row{grid-template-columns:1fr 1fr;padding:16px}.row>:first-child,.row>:nth-child(4),.row>:last-child{grid-column:1/-1}}`;

const SHELL_CSS = `main{max-width:none;padding:0}main>p.mut{max-width:1080px;margin:0;padding:40px 32px 40px 280px;border-left:0}html{scroll-padding-top:16px}
.shell{display:grid;grid-template-columns:248px minmax(0,1fr);min-height:100vh}main{background:linear-gradient(90deg,#0a1623 247px,#22384f 247px 248px,transparent 248px)}
.side{position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:18px;padding:20px 14px;background:#0a1623;border-right:1px solid #22384f}
.side .brand{display:flex;align-items:center;gap:10px;padding:4px 8px;color:var(--tx);text-decoration:none;font-weight:800;font-size:20px}.side .brand small{display:block;font:600 12px/1.2 system-ui,sans-serif;color:var(--mut)}
.side nav{display:flex;flex-direction:column;gap:2px;flex:1;overflow:auto}.side .grp{font:600 11px/1 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--mut);margin:14px 10px 6px}
.side nav a{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border-radius:8px;color:var(--tx);text-decoration:none;font-size:15px;font-weight:600;opacity:.85}
.side nav a:hover{opacity:1;background:var(--card)}.side em{font:700 12px/1 system-ui,sans-serif;font-style:normal;padding:4px 8px;border-radius:99px;background:#1b3049;color:var(--mut)}.side a.hot em{background:var(--ac);color:#111}
.side .foot{white-space:nowrap;border-top:1px solid #22384f;padding:14px 8px 0;display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--mut);font-size:14px}
.shell>.body{padding:36px 32px 0;max-width:1080px;width:100%}
@media (max-width:860px){.shell{display:block}.side{position:static;height:auto;border-right:0;border-bottom:1px solid #22384f;padding:14px}.side nav{flex-direction:row;flex-wrap:wrap}.side .grp{display:none}.side .foot{padding-top:12px}.shell>.body{padding:24px 18px 0}main{background:none}main>p.mut{padding:32px 18px}}`;

const day = (t) => new Date(t * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const post = (fields, label, cls = "") => `<form method="post" style="display:inline">${Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("")}<button${cls ? ` class="${cls}"` : ""}>${label}</button></form>`;
const termsPill = (a) => !a.agreed_at ? `<span class="pill warn">Not agreed</span>`
  : a.terms === TERMS_VERSION ? `<span class="pill ok">Current, ${day(a.agreed_at)}</span>` : `<span class="pill warn">Older version ${esc(a.terms)}</span>`;

export function adminPage({ step, email = "", error = "", accounts = [], reports = [], sso }) {
  const head = (sub) => `<div class="top"><div><div class="kick">Logbook · Admin</div><h1>Admin</h1><p>${sub}</p></div></div>`;
  if (step !== "in") return page("Admin", `${head("Sign in to manage testers and read feedback.")}${error ? `<p class="err">${esc(error)}</p>` : ""}<div class="box" style="padding:22px 24px;max-width:520px">${ssoButtons(sso, "admin")}<form method="post"><input type="hidden" name="step" value="email"><input type="email" name="email" required autocomplete="email" aria-label="Email" placeholder="Admin email"><p><button>Email me a link</button></p></form></div>`, ADMIN_CSS);

  const pending = accounts.filter((a) => a.status === "pending"), testers = accounts.filter((a) => a.status !== "pending");
  const current = testers.filter((a) => a.terms === TERMS_VERSION).length;
  const perAlias = reports.reduce((m, r) => (m[r.alias] = (m[r.alias] || 0) + 1, m), {});
  const fig = (href, n, label, hot) => `<a class="fig${hot ? " hot" : ""}" href="${href}"><b>${n}</b><span>${label}</span></a>`;

  const reqs = pending.map((a) => `<div class="box req"><div><div class="em">${esc(a.email)}</div><div class="meta">Asked ${day(a.requested_at)} · <span class="alias">${esc(a.alias)}</span> · Terms ${termsPill(a)}</div></div>
    <div class="acts">${post({ email: a.email, action: "approve" }, "Approve")}${post({ email: a.email, action: "decline" }, "Decline", "ghost")}</div></div>`).join("");
  const rows = testers.map((a) => `<div class="row"><div><div class="em">${esc(a.email)}</div><div class="alias">${esc(a.alias)}</div></div>
    <div class="when">${day(a.requested_at)}</div><div class="when">${perAlias[a.alias] || 0} sent</div><div>${termsPill(a)}</div>
    <div><details><summary>Remove</summary><div class="confirm">Removes ${esc(a.email)} and deletes their feedback, reports and sign-ins. This can't be undone.<p style="margin:10px 0 0">${post({ email: a.email, action: "remove" }, "Remove and delete data", "bad sm")}</p></div></details></div></div>`).join("");
  const reps = reports.map((r) => `<article class="box rep"><header><span class="pill${r.kind === "feedback" ? " ok" : ""}">${r.kind === "feedback" ? "Feedback" : "Usage report"}</span><span class="alias">${esc(r.alias)}</span><span class="when">${day(r.at)}</span>
    ${post({ action: "delete_report", id: r.id }, "Delete", "ghost sm")}</header><pre>${esc(r.text)}</pre></article>`).join("");

  // App-style shell: sidebar menu instead of the site's top bar. No JS, so on phones it becomes a strip above the content.
  const item = (href, label, n, hot) => `<a href="${href}"${hot ? ' class="hot"' : ""}><span>${label}</span>${n !== undefined ? `<em>${n}</em>` : ""}</a>`;
  const side = `<aside class="side" aria-label="Admin menu"><a class="brand" href="/logbook">${MARK}<span>Logbook<small>Admin</small></span></a>
    <nav><p class="grp">Admin</p>${item("#top", "Overview")}${item("#waiting", "Waiting", pending.length, pending.length > 0)}${item("#testers", "Testers", testers.length)}${item("#reports", "Feedback", reports.length)}
    <p class="grp">Site</p>${NAV.map(([t, h]) => item(h, t)).join("")}${item(SOURCE, "Source")}</nav>
    <div class="foot"><span>Signed in as admin</span>${post({ action: "signout" }, "Sign out", "ghost sm")}</div></aside>`;
  return page("Admin", `<div class="shell">${side}<div class="body"><div class="top" id="top"><div><div class="kick">Logbook · Admin</div><h1>Overview</h1><p>Approve testers, check terms and read what they send.</p></div></div>
  <div class="figs">${fig("#waiting", pending.length, pending.length === 1 ? "Request waiting for you" : "Requests waiting for you", pending.length > 0)}${fig("#testers", testers.length, testers.length === 1 ? "Approved tester" : "Approved testers")}
  ${fig("#testers", `${current}<span style="display:inline;font-size:22px;color:var(--mut);margin:0"> / ${testers.length}</span>`, "On the current terms")}${fig("#reports", reports.length, "Feedback and reports")}</div>
  <section id="waiting"><h2>Waiting for your decision</h2><p class="sub">Approving emails them the setup steps. Declining deletes the request.</p>${reqs || `<div class="box empty">Nothing waiting. New requests show up here and in your email.</div>`}</section>
  <section id="testers"><h2>Testers</h2><p class="sub">Everyone you've approved, with the Terms version they agreed to.</p><div class="box rows">${rows ? `<div class="row head"><div>Tester</div><div>Asked</div><div>Sent</div><div>Terms</div><div></div></div>${rows}` : `<div class="empty">No testers yet.</div>`}</div></section>
  <section id="reports"><h2>Feedback and reports</h2><p class="sub">Newest first. Testers only send these after they review and OK them.</p>${reps || `<div class="box empty">Nothing yet.</div>`}</section></div></div>`, ADMIN_CSS + SHELL_CSS, false);
}

// The site's one script, served from /logbook/copy.js (the CSP allows it and nothing else): copy buttons, and
// a "Working…" state that ignores a second submit, so a double click can't send a form twice.
// Buttons aren't disabled, so the clicked button's name and value still go with the form.
export const COPY_JS = `document.addEventListener("click",e=>{const b=e.target.closest("[data-copy]");if(!b)return;navigator.clipboard.writeText(b.dataset.copy).then(()=>{const t=b.textContent;b.textContent="Copied";setTimeout(()=>b.textContent=t,1500)})});
document.addEventListener("submit",e=>{const f=e.target;if(f.dataset.busy){e.preventDefault();return}f.dataset.busy="1";f.setAttribute("aria-busy","true");const b=e.submitter;if(b&&!b.value){b.dataset.label=b.textContent;b.textContent="Working…"}if(b)b.style.opacity=".6"});
addEventListener("pageshow",()=>{for(const f of document.querySelectorAll("form[data-busy]")){delete f.dataset.busy;f.removeAttribute("aria-busy");for(const b of f.querySelectorAll("button")){b.style.opacity="";if(b.dataset.label){b.textContent=b.dataset.label;delete b.dataset.label}}}});`;
