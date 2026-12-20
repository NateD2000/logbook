// Run: node uptime/test.mjs
import assert from "node:assert/strict";
import { check } from "./index.js";
const res = (s, t) => new Response(t, { status: s });
const good = async (u) => u.includes("authorize") ? res(400, "This sign-in link isn&#39;t valid.") : u.includes("well-known") ? res(200, '{"issuer":"x"}') : res(200, "<title>Logbook</title>");
assert.deepEqual(await check(good), []);
assert.deepEqual(await check(async (u) => u.includes("authorize") ? res(500, "err") : good(u)), ["database: HTTP 500"]);
assert.equal((await check(async () => { throw new TypeError("x"); })).length, 3);
console.log("uptime ok");
