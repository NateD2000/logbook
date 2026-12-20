# Logbook privacy

Private by design, not anonymous. The live policy is https://nateholmes.ai/logbook/privacy and the terms are at https://nateholmes.ai/logbook/terms (both in `mcp/src/pages.js`). The code that enforces it is in `mcp/src`.

## Never collected
Logbook entries, chats, names of people, companies or projects, tags, files, or anything marked Private. A Logbook is a Claude artifact in the member's own Claude account. The connector has no tool that reads it.

## Kept on the server (Cloudflare D1, the developer's Cloudflare account)
| What | Why | How long |
|---|---|---|
| Email address, a random tester name, approval status, Terms version agreed and when | Sign-in; proof of agreement | Until the member or the developer removes access; undecided requests 90 days |
| Sign-in links and tokens, as SHA-256 hashes only (with the email while a link is unused) | Keep the member signed in | Links 15 min; access 1 hour; refresh 30 days, one use each |
| With Google, Microsoft, Claude or LinkedIn sign-in: only the verified email they return (scope `openid email`) | Match the member to their approved address | Not kept beyond the email above |
| Times sign-in links were sent | Limit to 5 links an hour | 24 hours |
| A count of recent requests per network address, keyed by a SHA-256 hash, never the address | Rate limits on access requests, sign-in starts, connector registration and sends | 24 hours |
| Feedback and weekly usage reports the member chose to send, under their tester name | Improve the Logbook | Until the member deletes them, at most 365 days |

## Checks
1. Usage reports are counts from fixed lists. Any other field or value is refused. Counts of 1 or 2 show as "under 3".
2. Free text is refused if it has an email address, web address, phone or long number, money amount, a sensitive word, or a capitalized name (`privacyIssues` in `mcp/src/tools.js`). Refused text is never stored.
3. The member sees the exact text and says Send before anything is sent.
4. A nightly job re-checks stored text with the current rules and deletes anything that fails, plus expired records.

## Who sees it
Only the developer, signed in with an emailed link. Notices carry no contents. Email goes through Cloudflare's email service.

## Member controls
`show_my_data` lists everything held for the member, word for word. `delete_my_data` deletes what they sent, or with `everything` their whole account record too, which ends access. The app's Settings, Delete all my data, wipes the Logbook artifact itself. Other requests: logbook@nateholmes.ai. Removing a member deletes their tokens and everything they sent.
