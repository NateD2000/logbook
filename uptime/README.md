# Uptime watchdog

Cloudflare Worker `logbook-uptime`, cron `*/5 * * * *`, compatibility flag `global_fetch_strictly_public` (so it reaches the site's own route over the public internet).
Bindings: `KV` (the site's namespace, key `uptime:state`), `EMAIL` (send_email to the account's verified routing address), secret `EMAIL_TO` (that address).
Deployed by API upload of `index.js` with that metadata; workers.dev is off. Test: `node uptime/test.mjs`.
