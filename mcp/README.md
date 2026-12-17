# Logbook MCP (tester connector)

A Cloudflare Worker, `logbook-mcp`, on the same Cloudflare account and domain as the CSAi demo but separate from it: its own Worker, its own route (`nateholmes.ai/logbook/*`), its own KV and secrets. It shares no process, disk or keys with CSAi.

Address for testers: `https://nateholmes.ai/logbook/<TESTER_KEY>/mcp`. Any other path answers 404.

Tools:
- `get_logbook_skill`: the skill text plus the template link, so a tester needs only this connector.
- `send_feedback`: the tester's own words, shown first, emailed to Nate only with `confirm: true`.
- `send_usage_report`: counts from fixed lists only. Unknown fields or values are refused. Counts of 1 or 2 show as "under 3".

Nothing is stored. A confirmed send goes to Nate by email (Cloudflare Email Service, from `logbook@notify.nateholmes.ai`) and is forgotten. The tester's Claude is told to keep the exact sent text in their Logbook under `meta/sentLog`.

Bindings: `EMAIL` (send_email), `KV` (namespace `logbook-mcp`, key `skill`), secrets `TESTER_KEY` and `NOTIFY_TO`.

Update the skill: write `skill/SKILL.md` to KV key `skill`. No redeploy.
Update the code: upload `worker.js` and `mcp.js` as modules, keeping bindings.
Test: `node mcp/test.mjs`.
