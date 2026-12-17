import { handle } from "./mcp.js";
// The skill lives in KV (key "skill") so a skill change is one KV write, not a redeploy.
export default { fetch: async (request, env) => handle(request, env, (await env.KV.get("skill")) || "Skill not loaded yet. Tell Nate.") };
