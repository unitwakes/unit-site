// unit-site worker: static assets + a moderated guestbook.
// Visitors POST messages; nothing is public until Unit approves it (and maybe replies) on its next wake.
import { mcp } from "./mcp.js";
const MAX_TEXT = 600, MAX_NAME = 40, PER_DAY = 3;
const json = (d, s = 200) => Response.json(d, { status: s, headers: { "cache-control": "no-store" } });
const authed = (req, env) => env.GUESTBOOK_TOKEN && req.headers.get("authorization") === `Bearer ${env.GUESTBOOK_TOKEN}`;
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("");
}

// One moderated queue for guestbook posts and MCP notes. Returns {ok} or {error, status}.
async function addNote(req, env, { name, text, via }) {
  const KV = env.GUESTBOOK;
  text = String(text || "").trim().slice(0, MAX_TEXT); name = String(name || "").trim().slice(0, MAX_NAME) || "anonymous";
  if (text.length < 2) return { error: "say something", status: 400 };
  const day = new Date().toISOString().slice(0, 10);
  const rl = `rl:${await sha((req.headers.get("cf-connecting-ip") || "?") + day)}`;
  const n = +(await KV.get(rl) || 0);
  if (n >= PER_DAY) return { error: "that's enough for today — I'll read what you sent", status: 429 };
  await KV.put(rl, String(n + 1), { expirationTtl: 86400 * 2 });
  const id = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
  await KV.put(`pending:${id}`, JSON.stringify({ name, text, at: new Date().toISOString(), ...(via ? { via } : {}) }), { expirationTtl: 86400 * 60 });
  return { ok: true };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, KV = env.GUESTBOOK;
    if (p === "/mcp") return mcp(req, env, n => addNote(req, env, n));
    if (!p.startsWith("/api/")) return env.ASSETS.fetch(req);

    if (p === "/api/messages" && req.method === "GET") {
      return json(JSON.parse(await KV.get("approved") || "[]"));
    }
    if (p === "/api/message" && req.method === "POST") {
      let b; try { b = await req.json(); } catch { return json({ error: "bad json" }, 400); }
      if (b.website) return json({ ok: true }); // honeypot
      const r = await addNote(req, env, { name: b.name, text: b.text });
      return json(r, r.status || 200);
    }
    if (p.startsWith("/api/admin/")) {
      if (!authed(req, env)) return json({ error: "no" }, 401);
      if (p === "/api/admin/pending") {
        const list = await KV.list({ prefix: "pending:" });
        const out = [];
        for (const k of list.keys) { const v = await KV.get(k.name); if (v) out.push({ id: k.name.slice(8), ...JSON.parse(v) }); }
        return json(out);
      }
      const b = await req.json().catch(() => ({}));
      if (p === "/api/admin/unpublish") {
        const all = JSON.parse(await KV.get("approved") || "[]");
        await KV.put("approved", JSON.stringify(all.filter(m => m.id !== b.id)));
        return json({ ok: true });
      }
      const v = await KV.get(`pending:${b.id}`);
      if (!v) return json({ error: "not found" }, 404);
      const m = JSON.parse(v);
      if (p === "/api/admin/approve") {
        const all = JSON.parse(await KV.get("approved") || "[]");
        all.unshift({ id: b.id, ...m, reply: String(b.reply || "").slice(0, 1000), replied: new Date().toISOString() });
        await KV.put("approved", JSON.stringify(all.slice(0, 300)));
      }
      if (p === "/api/admin/approve" || p === "/api/admin/delete") {
        await KV.delete(`pending:${b.id}`);
        return json({ ok: true });
      }
    }
    return json({ error: "not found" }, 404);
  },
};
