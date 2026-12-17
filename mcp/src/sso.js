// "Continue with Google / Microsoft" for the Logbook site. GPL-3.0-or-later.
// OpenID Connect, id_token returned by form_post: no client secret is held anywhere.
// Each sign-in is bound to the browser that started it (cookie) and to a one-use nonce stored in D1.

const CONSUMER_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad"; // Microsoft personal accounts

export const PROVIDERS = {
  google: {
    name: "Google", env: "GOOGLE_CLIENT_ID",
    auth: "https://accounts.google.com/o/oauth2/v2/auth",
    jwks: "https://www.googleapis.com/oauth2/v3/certs",
    issuerOk: (iss) => iss === "https://accounts.google.com" || iss === "accounts.google.com",
    email: (c) => (c.email_verified === true || c.email_verified === "true" ? c.email : ""),
  },
  microsoft: {
    name: "Microsoft", env: "MICROSOFT_CLIENT_ID",
    auth: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    jwks: "https://login.microsoftonline.com/common/discovery/v2.0/keys",
    issuerOk: (iss, c) => !!c.tid && iss === `https://login.microsoftonline.com/${c.tid}/v2.0`,
    // Work-account email claims can be set by a tenant admin, so trust them only when Microsoft marks the domain verified.
    email: (c) => (c.email && (c.tid === CONSUMER_TENANT || c.xms_edov === true || c.xms_edov === "1" || c.xms_edov === 1) ? c.email : ""),
  },
};

export const enabled = (env) => Object.entries(PROVIDERS).filter(([, p]) => env[p.env]).map(([id, p]) => ({ id, name: p.name }));

const b64urlDecode = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const keyCache = new Map(); // jwks url -> { at, keys }

async function keysFor(url, fetcher) {
  const hit = keyCache.get(url);
  if (hit && Date.now() - hit.at < 3600e3) return hit.keys;
  const res = await fetcher(url);
  if (!res.ok) throw new Error("could not load signing keys");
  const keys = (await res.json()).keys || [];
  keyCache.set(url, { at: Date.now(), keys });
  return keys;
}

// Verifies an RS256 id_token. Returns its claims, or throws.
export async function verifyIdToken(token, provider, clientId, fetcher = fetch, nowSec = Math.floor(Date.now() / 1000)) {
  const p = PROVIDERS[provider];
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("malformed token");
  const header = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])));
  if (header.alg !== "RS256") throw new Error("unexpected algorithm");
  const jwk = (await keysFor(p.jwks, fetcher)).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("unknown signing key");
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlDecode(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
  if (!ok) throw new Error("bad signature");
  const c = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1])));
  if (!p.issuerOk(c.iss, c)) throw new Error("wrong issuer");
  if (c.aud !== clientId) throw new Error("wrong audience");
  if (!(c.exp > nowSec - 60) || (c.iat && c.iat > nowSec + 300)) throw new Error("expired");
  return c;
}
