// Pure parts of the Logbook connector: fixed lists, privacy checks, message text, tool list.
export const TYPES = ["commitment","decision","deadline","waiting","person","lesson","idea","metric","definition","win","rhythm","guidance","note"];
export const FEATURES = ["setup","save","ask","recall","weekly_review","accomplishments","patterns","subject_map","team_logbook","send_to_team","sharing","brand","color_schemes","auto_save","meeting_sweep","chat_sweep","backfill","top_of_mind","needs_you"];
export const TOPICS = ["Hiring","Budget","Operations","Strategy","Board","Customers","Projects","Communications","Other"];
export const TEMPLATE = "https://claude.ai/artifact/MoxVmK39FKtpJQA82YCaLu";

// Words a tester may capitalize mid-sentence: app and product words, not names.
const ALLOWED_CAPS = new Set(["I","I'm","I've","I'd","OK","Logbook","Logbooks","Claude","Team","Weekly","Review","Patterns","Accomplishments",
  "Settings","Private","Shareable","Send","Save","Skip","Edit","Ask","Recall","Subject","Map","Brand","Chief","Staff","CoS","AI","MCP",
  "Android","iPhone","iOS","Mac","Windows","Chrome","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday","PDF","UI"]);
// Ordinary sentence openers. Any other capitalized first word may be a name, so it's flagged too.
const OPENERS = new Set(("the a an it its this that these those there here i i'm i've we our my you your they their he she his her when while if after before " +
  "because but and or so also then now next maybe please thanks thank overall great good nice love loved liked like works worked would could should " +
  "can can't cannot didn't doesn't don't wasn't isn't it's not no yes some most more less much many one two each every all any setup saving adding " +
  "using finding getting nothing something everything sometimes often once twice still just very really too easy hard slow fast quick clear confusing " +
  "felt seemed looks looked feels what why how where which who").split(" "));
// Words that point at confidential matters. Refused even in lower case.
const BLOCKED = ["confidential","proprietary","acquisition","merger","layoff","layoffs","lawsuit","litigation","salary","salaries",
  "compensation","revenue","ebitda","valuation","termination","fired","pip","diagnosis","nda","password","ssn","customer list","board deck"];

// Returns the reasons a free-text field may carry identifying or confidential detail. Empty list means it passed.
export function privacyIssues(text) {
  const t = String(text || "");
  const out = [];
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(t)) out.push("an email address");
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|org|net|io|ai|co|gov|edu)\b/i.test(t)) out.push("a web address");
  if (/(\+?\d[\d\s().-]{7,}\d)/.test(t)) out.push("a phone or account number");
  if (/[$€£¥]\s?\d|\b\d+(\.\d+)?\s?(k|m|bn|million|billion|usd|dollars)\b/i.test(t)) out.push("a money amount");
  if (/\b\d{4,}\b/.test(t)) out.push("a long number");
  const lower = t.toLowerCase();
  const hit = BLOCKED.filter((w) => new RegExp(`\\b${w}\\b`).test(lower));
  if (hit.length) out.push(`a sensitive word (${hit.join(", ")})`);
  // Capitalized words not at a sentence start are likely names of people, companies or projects.
  const names = [];
  for (const m of t.matchAll(/[A-Z][\w'&-]*/g)) {
    const before = t.slice(0, m.index).trimEnd();
    const sentenceStart = before === "" || /[.!?:\n]$/.test(before) || /[.!?:]["')\]]$/.test(before);
    if (ALLOWED_CAPS.has(m[0]) || (sentenceStart && OPENERS.has(m[0].toLowerCase()))) continue;
    names.push(m[0]);
  }
  if (names.length) out.push(`what looks like a name (${[...new Set(names)].join(", ")})`);
  return out;
}

const err = (m) => { throw new Error(m); };
const bucket = (n) => (n > 0 && n < 3 ? "under 3" : String(n));
const int = (v, k) => (Number.isInteger(v) && v >= 0 && v <= 999 ? v : err(`${k} must be a whole number 0 to 999`));
const only = (obj, allowed, k) => { for (const x of Object.keys(obj || {})) if (!allowed.includes(x)) err(`${k}: "${x}" is not allowed`); };
function freeText(v, max, k) {
  if (v === undefined || v === "") return "";
  if (typeof v !== "string" || v.length > max) err(`${k} must be text up to ${max} characters`);
  const issues = privacyIssues(v);
  if (issues.length) err(`${k} has ${issues.join("; ")}. Rewrite it in general terms with no names, numbers, companies or confidential matters, show the member, and try again`);
  return v.trim();
}

export function feedbackText(a) {
  only(a, ["text", "confirm"], "feedback");
  const text = freeText(a.text, 2000, "text") || err("text is empty");
  return { kind: "feedback", subject: "Logbook feedback", text, free: text };
}

export function reportText(a) {
  only(a, ["week","saved_by_type","topics","features_used","worked","didnt_work","errors","comment","confirm"], "report");
  if (typeof a.week !== "string" || !/^\d{4}-W\d{2}$/.test(a.week)) err("week must look like 2026-W51");
  const lines = [`Week ${a.week}`];
  for (const [k, list] of [["saved_by_type", TYPES], ["topics", TOPICS]]) {
    if (a[k] !== undefined && (typeof a[k] !== "object" || Array.isArray(a[k]))) err(`${k} must be counts`);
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
  const c = freeText(a.comment, 500, "comment");
  if (c) lines.push(`Comment: ${c}`);
  return { kind: "report", subject: `Logbook weekly usage ${a.week}`, text: lines.join("\n"), free: c };
}

export const SHOW_FIRST = "Show the member this text exactly, word for word, and ask: Send, Edit or Skip. Call again with confirm=true only after they choose Send. On Skip, send nothing.";

const noArgs = { type: "object", properties: {}, additionalProperties: false };
export const tools = [
  { name: "get_logbook_skill",
    description: "The Logbook skill: how to set up a Logbook and use it in every chat. Read it before setting up or using a Logbook, and follow it.",
    inputSchema: noArgs },
  { name: "send_feedback",
    description: "Send the member's own feedback about the Logbook to the developer. Use only words the member typed for this, never entry text. Before calling, remove names, companies, numbers and confidential matters; the server refuses them too. First call without confirm, show the exact text, then confirm only after they choose Send. The member can see and delete it later.",
    inputSchema: { type: "object", additionalProperties: false, required: ["text"], properties: {
      text: { type: "string", maxLength: 2000, description: "The member's feedback, in general terms." },
      confirm: { type: "boolean" } } } },
  { name: "send_usage_report",
    description: "Opt-in weekly usage summary for the developer: counts from fixed lists only, built from the Logbook's own counts, never from entry text. Never count Private-tagged entries. Topics are the fixed list, never the member's tags. First call without confirm, show the exact text, then confirm only after they choose Send.",
    inputSchema: { type: "object", additionalProperties: false, required: ["week"], properties: {
      week: { type: "string", pattern: "^\\d{4}-W\\d{2}$", description: "ISO week, e.g. 2026-W51." },
      saved_by_type: { type: "object", additionalProperties: false, properties: Object.fromEntries(TYPES.map((t) => [t, { type: "integer", minimum: 0, maximum: 999 }])) },
      topics: { type: "object", additionalProperties: false, properties: Object.fromEntries(TOPICS.map((t) => [t, { type: "integer", minimum: 0, maximum: 999 }])) },
      features_used: { type: "array", items: { enum: FEATURES } },
      worked: { type: "array", items: { enum: FEATURES } },
      didnt_work: { type: "array", items: { enum: FEATURES } },
      errors: { type: "integer", minimum: 0, maximum: 999 },
      comment: { type: "string", maxLength: 500, description: "Only general words the member typed for this report." },
      confirm: { type: "boolean" } } } },
  { name: "show_my_data",
    description: "Everything the server holds about this member, word for word: their account record (email, tester name, status, Terms agreement) and their feedback and reports. Show it to them as is.",
    inputSchema: noArgs },
  { name: "delete_my_data",
    description: "Delete the member's data from the server, for good. Pass id to delete one item (from show_my_data), all=true for everything they sent, or everything=true to also delete their email, Terms record and sign-ins, which ends their access. For \"delete all my Logbook data\" use everything=true. Ask the member first.",
    inputSchema: { type: "object", additionalProperties: false, properties: { id: { type: "string" }, all: { type: "boolean" }, everything: { type: "boolean" } } } },
];
