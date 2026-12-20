// Uptime watchdog for nateholmes.ai/logbook. Runs every 5 minutes from a separate Worker, so a bad deploy,
// a broken route or a database outage on the site is caught. It can't see a Cloudflare-wide outage.
// Emails the developer after 2 failed checks in a row, and again when the site recovers.
const SITE = "https://nateholmes.ai/logbook";
const CHECKS = [
  ["home page", SITE, (r, t) => r.status === 200 && t.includes("Logbook")],
  ["sign-in metadata", "https://nateholmes.ai/.well-known/oauth-authorization-server/logbook", (r, t) => r.status === 200 && t.includes('"issuer"')],
  ["database", `${SITE}/authorize?client_id=uptime-check`, (r, t) => r.status === 400 && t.includes("sign-in link")], // this path reads D1
];

export async function check(fetcher = fetch) {
  const failed = [];
  for (const [name, url, ok] of CHECKS) {
    try {
      const r = await fetcher(url, { headers: { "User-Agent": "logbook-uptime" }, signal: AbortSignal.timeout(10000) });
      if (!ok(r, await r.text())) failed.push(`${name}: HTTP ${r.status}`);
    } catch (e) { failed.push(`${name}: ${e.name === "TimeoutError" ? "no answer in 10 s" : "unreachable"}`); }
  }
  return failed;
}

async function run(env) {
  const failed = await check();
  const prev = JSON.parse((await env.KV.get("uptime:state")) || '{"down":false,"fails":0,"started":false}');
  const fails = failed.length ? prev.fails + 1 : 0;
  const send = (subject, text) => env.EMAIL.send({ to: env.EMAIL_TO, from: { email: "logbook@notify.nateholmes.ai", name: "Logbook uptime" }, subject, text });
  let down = prev.down;
  if (!prev.started) await send("Logbook uptime monitor is on", `Checking ${SITE} every 5 minutes. You'll get an email if it fails twice in a row, and another when it recovers.\n\nRight now: ${failed.length ? failed.join("; ") : "all checks pass"}.`);
  if (!down && fails >= 2) { down = true; await send("Logbook is DOWN", `Failed twice in a row:\n${failed.join("\n")}\n\nSearch Workers Logs for logbook-mcp for details.`); }
  if (down && !failed.length) { down = false; await send("Logbook is back up", `All checks pass again on ${SITE}.`); }
  await env.KV.put("uptime:state", JSON.stringify({ down, fails, started: true, at: new Date().toISOString(), failed }));
  return { down, failed };
}

export default {
  scheduled: (_e, env, ctx) => ctx.waitUntil(run(env)),
};
