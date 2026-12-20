# Production checklist

Status of the Logbook site and connector (`mcp/`) and the Logbook app (`app/`) against a standard production checklist. Checked 2026-12-20.

The app's entries live in each member's own Claude artifact storage, run by Anthropic. The server never holds them. So backup, database and upload items below cover the server's D1 database only, unless noted.

| # | Item | Status | Where |
|---|---|---|---|
| 1 | Input validation on every field | Done | Emails `cleanEmail`; tool arguments `only`/`int`/`freeText` in `tools.js`; OAuth parameters `checkAuthorize`; app fields have `maxlength` and are re-checked in `saveEntry`/`extras` |
| 2 | Readable error messages | Done | Every refusal is a sentence. Unreadable forms answer 400 "That form didn't come through". Unexpected errors answer a plain 500 page (JSON for `/mcp`, `/token`, `/register`) via `handle()` |
| 3 | Rate limits | Done | Sign-in links 5/hour per email; access requests 10/hour, "Continue with" starts 30/hour, connector registration 60/hour per network address (hashed with a secret); sends 20/day per tester; wrong sign-in number cancels the link |
| 4 | Timeouts on outside calls | Done | Sign-in provider token and key fetches: 8 s (`withTimeout`). D1, KV and email are Cloudflare bindings, not outside calls |
| 5 | Retries | Done | Provider signing keys: one retry. Email send: one retry. The provider code exchange is not retried, because a code works once |
| 6 | Loading states | Done | Site forms show "Working…" (`copy.js`); sign-in wait page; app shows "Loading…", "Saving…", "Sending…", "Deleting..." |
| 7 | Empty states | Done | Admin (nothing waiting, no testers, no reports); app list, map, patterns, tidy, weekly review, shared view |
| 8 | Real 404 page | Done | Unknown `/logbook/*` paths get a branded 404 with a link home |
| 9 | Database backups | Done | D1 Time Travel is always on: restore to any minute in the last 7 days (Free) or 30 days (Paid). App: members export from the app; storage is Anthropic's |
| 10 | Tested restore | Passed 2026-12-20 | Live data copied into a throwaway D1 database, all rows deleted, Time Travel restore to the earlier bookmark, every table's row count matched live, throwaway deleted. Live database also returned a bookmark from 2 days back. Steps in `TESTS.md`, "Restore test" |
| 11 | Secrets in environment variables | Done | `NOTIFY_TO`, `CLAUDE_CLIENT_SECRET`, `LINKEDIN_CLIENT_SECRET` are Worker secrets. Client IDs are public by design. No secret is in the repo |
| 12 | Separate dev and live databases | Done for code, not for a staging site | Tests run on an in-memory database (`node mcp/test.mjs`); app tests on mock storage and the "Logbook (test)" artifacts. There's no staging Worker |
| 13 | Searchable logs | Done | Workers Logs on (`observability` in `wrangler.jsonc`), 7 days, searchable in Cloudflare Observability. Query strings are redacted, because sign-in links carry tokens there. Errors log as JSON with path and method, never bodies |
| 14 | Uptime alerts | Done | Worker `logbook-uptime` (`uptime/`) checks the home page, sign-in metadata and a database-backed page every 5 minutes. It emails the developer after 2 failures in a row and on recovery. It runs on Cloudflare too, so it can't see a Cloudflare-wide outage; add an outside checker such as UptimeRobot if that matters |
| 15 | Error tracking | Done | Unexpected errors are logged and email the developer, at most once an hour (`alertAdmin`) |
| 16 | Upload size limits | Done | Requests over 64 KB answer 413. App logo: files over 5 MB refused, stored logo capped at 200 KB after resizing |
| 17 | Duplicate submit protection | Done | Site: second submit ignored (`copy.js`). App: entry and request forms ignore a second submit (`once`). Server: the same feedback within 10 minutes isn't stored or sent twice; access requests and approvals are idempotent |
| 18 | Session expiration | Done | Sign-in links 15 min; access tokens 1 hour; refresh tokens 30 days, one use each; admin session 30 days; approve links 3 days. Nightly sweep deletes expired rows |
