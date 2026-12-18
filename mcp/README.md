# Logbook site and connector

Served at https://nateholmes.ai/logbook by one Cloudflare Worker, `logbook-mcp`. It's on the same Cloudflare account and domain as the CSAi demo, but shares no code, process, database or keys with it.

| Path | What |
|---|---|
| `/logbook` | Home page and request-access form |
| `/logbook/setup` | Setup steps for approved testers |
| `/logbook/privacy` | Privacy policy: what's kept, where, for how long, and how it's checked |
| `/logbook/terms` | Terms of use (no warranty, liability cap, Colorado law) |
| `/logbook/it` | IT kit: summary for a Claude admin and a ready-to-send request email |
| `/logbook/mcp` | The connector (MCP over HTTP, OAuth bearer token required) |
| `/logbook/authorize`, `/token`, `/register` | OAuth 2.1 with PKCE S256 and dynamic registration (claude.ai and claude.com redirects only) |
| `/logbook/admin` | Developer only: approve requests, read and delete reports |

Code: `src/index.js` (routes, sign-in, storage), `src/tools.js` (fixed lists, privacy checks, tool list), `src/pages.js` (HTML). No dependencies.
Data: Cloudflare D1 database `logbook` (`schema.sql`). The skill text is in KV key `skill`. What's kept is listed in [PRIVACY.md](../PRIVACY.md).
Config: `wrangler.jsonc`. Secret `NOTIFY_TO` (the developer's address for notices and admin sign-in).

Test: `node mcp/test.mjs` (in-memory database; covers sign-in, PKCE, one-use sign-in links and tokens, admin, every tool, refusals, the nightly sweep and escaping).

Deploy: `npx wrangler deploy` from `mcp/`, then apply `schema.sql` to a new database. Update the skill by writing `skill/SKILL.md` to KV key `skill`.
