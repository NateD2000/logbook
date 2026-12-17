// Logbook MCP for testers. Stateless: nothing is stored; a confirmed send is emailed to Nate and forgotten.
const TYPES = ["commitment","decision","deadline","waiting","person","lesson","idea","metric","definition","win","note"];
const FEATURES = ["setup","save","ask","recall","weekly_review","accomplishments","patterns","subject_map","team_logbook","send_to_team","sharing","brand","color_schemes"];
const TOPICS = ["Hiring","Budget","Operations","Strategy","Board","Customers","Projects","Communications","Other"];
const TEMPLATE = "https://claude.ai/artifact/MoxVmK39FKtpJQA82YCaLu";

const SHOW_FIRST = "Show the member this text exactly, word for word, and ask: Send, Edit or Skip. Call again with confirm=true only after they choose Send. On Skip, send nothing.";

const tools = [
  { name: "get_logbook_skill",
    description: "The Logbook skill: how to set up a Logbook and use it in every chat. Read it before setting up or using a Logbook, and follow it.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "send_feedback",
    description: "Send the member's own feedback about the Logbook to Nate. Use only words the member typed for this, never entry text, names or company details. First call without confirm to get the exact text, show it, then confirm. Nothing is stored.",
    inputSchema: { type: "object", additionalProperties: false, required: ["text"], properties: {
      text: { type: "string", maxLength: 2000, description: "The member's feedback, in their words." },
      signed: { type: "string", maxLength: 80, description: "Name to sign with, only if the member gives one. Leave out to send unsigned." },
      confirm: { type: "boolean" } } } },
  { name: "send_usage_report",
    description: "Opt-in weekly usage summary for Nate: counts from fixed lists only. Build it from the Logbook's own counts, never from entry text. Never include Private-tagged entries, names, tags or subjects. First call without confirm, show the member the exact text, then confirm only after they choose Send.",
    inputSchema: { type: "object", additionalProperties: false, required: ["week"], properties: {
      week: { type: "string", pattern: "^\\d{4}-W\\d{2}$", description: "ISO week, e.g. 2026-W51." },
      saved_by_type: { type: "object", additionalProperties: false, properties: Object.fromEntries(TYPES.map(t => [t, { type: "integer", minimum: 0, maximum: 999 }])) },
      topics: { type: "object", additionalProperties: false, description: "Fixed categories only, never the member's tags.", properties: Object.fromEntries(TOPICS.map(t => [t, { type: "integer", minimum: 0, maximum: 999 }])) },
      features_used: { type: "array", items: { enum: FEATURES } },
      worked: { type: "array", items: { enum: FEATURES } },
      didnt_work: { type: "array", items: { enum: FEATURES } },
      errors: { type: "integer", minimum: 0, maximum: 999 },
      comment: { type: "string", maxLength: 500, description: "Only words the member typed for this report." },
      confirm: { type: "boolean" } } } },
];

const err = (m) => { throw new Error(m); };
const bucket = (n) => (n > 0 && n < 3 ? "under 3" : String(n));
const int = (v, k) => (Number.isInteger(v) && v >= 0 && v <= 999 ? v : err(`${k} must be a whole number 0 to 999`));
const only = (obj, allowed, k) => { for (const x of Object.keys(obj || {})) if (!allowed.includes(x)) err(`${k}: "${x}" is not allowed`); };
const str = (v, max, k) => (v === undefined ? "" : typeof v === "string" && v.length <= max ? v.trim() : err(`${k} must be text up to ${max} characters`));

function feedbackText(a) {
  only(a, ["text", "signed", "confirm"], "feedback");
  const text = str(a.text, 2000, "text") || err("text is empty");
  const signed = str(a.signed, 80, "signed");
  return { subject: "Logbook feedback", text: `${text}\n\n${signed ? "From: " + signed : "Unsigned"}` };
}

function reportText(a) {
  only(a, ["week","saved_by_type","topics","features_used","worked","didnt_work","errors","comment","confirm"], "report");
  if (typeof a.week !== "string" || !/^\d{4}-W\d{2}$/.test(a.week)) err("week must look like 2026-W51");
  const lines = [`Week ${a.week}`];
  for (const [k, list] of [["saved_by_type", TYPES], ["topics", TOPICS]]) {
    only(a[k], list, k);
    const parts = Object.entries(a[k] || {}).map(([t, n]) => [t, int(n, `${k}.${t}`)]).filter(([, n]) => n > 0).map(([t, n]) => `${t} ${bucket(n)}`);
    lines.push(`${k === "topics" ? "Topics" : "Saved"}: ${parts.join(", ") || "none"}`);
  }
  for (const [k, label] of [["features_used", "Used"], ["worked", "Worked"], ["didnt_work", "Didn't work"]]) {
    const v = a[k] || [];
    if (!Array.isArray(v)) err(`${k} must be a list`);
    for (const f of v) if (!FEATURES.includes(f)) err(`${k}: "${f}" is not allowed`);
    lines.push(`${label}: ${[...new Set(v)].join(", ") || "none"}`);
  }
  lines.push(`Errors: ${bucket(a.errors === undefined ? 0 : int(a.errors, "errors"))}`);
  const c = str(a.comment, 500, "comment");
  if (c) lines.push(`Comment: ${c}`);
  return { subject: `Logbook weekly usage ${a.week}`, text: lines.join("\n") };
}

async function callTool(name, a, env, skill) {
  if (name === "get_logbook_skill") return `${skill}\n\nLogbook template: ${TEMPLATE}`;
  const build = { send_feedback: feedbackText, send_usage_report: reportText }[name] || err(`Unknown tool ${name}`);
  const msg = build(a || {});
  if (a.confirm !== true) return `NOT SENT YET. ${SHOW_FIRST}\n\n---\n${msg.text}\n---`;
  await env.EMAIL.send({ to: env.NOTIFY_TO, from: { email: "logbook@notify.nateholmes.ai", name: "Logbook (tester)" }, subject: msg.subject, text: msg.text });
  return `Sent to Nate, exactly this:\n\n${msg.text}\n\nThe server kept no copy. Add this text and today's date to the member's Logbook under meta/sentLog so they can check what was sent.`;
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function handle(request, env, skill) {
  const url = new URL(request.url);
  if (!env.TESTER_KEY || url.pathname !== `/logbook/${env.TESTER_KEY}/mcp`) return new Response("Not found", { status: 404 });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  let m;
  try { m = await request.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  if (Array.isArray(m)) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Batches not supported" } }, 400);
  if (m.id === undefined) return new Response(null, { status: 202 }); // notification
  const ok = (result) => json({ jsonrpc: "2.0", id: m.id, result });
  switch (m.method) {
    case "initialize":
      return ok({ protocolVersion: m.params?.protocolVersion || "2025-06-18", capabilities: { tools: {} },
        serverInfo: { name: "logbook", version: "0.1.0" },
        instructions: "Logbook for testers (Nate's demo). Call get_logbook_skill first and follow it. Feedback and usage reports go to Nate only after the member sees the exact text and chooses Send. Private by design: no entries, names, tags or company details are ever sent, but it isn't anonymous, since Nate knows his testers." });
    case "ping": return ok({});
    case "tools/list": return ok({ tools });
    case "tools/call":
      try { return ok({ content: [{ type: "text", text: await callTool(m.params?.name, m.params?.arguments || {}, env, skill) }] }); }
      catch (e) { return ok({ content: [{ type: "text", text: `Refused: ${e.message}. Nothing was sent.` }], isError: true }); }
    default: return json({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Method not found" } });
  }
}
