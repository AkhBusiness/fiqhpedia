import { json } from "./_db.js"
import { noteOf } from "./notes.js"
import { fromSite, isAdmin } from "./_session.js"
import { prepareUsers } from "./_users.js"

/** /api/inbox — the owner's side: every question and message, and who has an account. */
export async function onRequest({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "session" }, 401)
  const { method } = request
  if (method !== "GET" && !fromSite(request)) return json({ error: "origin" }, 403)
  if (!env.DB) return method === "GET" ? json({ notes: [], users: [], resets: [] }) : json({ error: "db" }, 503)
  const db = env.DB
  await prepareUsers(db)
  if (method === "GET") {
    const [notes, users, resets] = await db.batch([
      db.prepare("SELECT n.*, u.name FROM notes n JOIN users u ON u.id = n.user ORDER BY n.id DESC LIMIT 500"),
      db.prepare("SELECT u.name, u.created, (SELECT COUNT(*) FROM notes n WHERE n.user = u.id) AS notes FROM users u ORDER BY u.created DESC LIMIT 1000"),
      db.prepare("SELECT r.id, r.text, r.sent, u.name, u.created, (SELECT COUNT(*) FROM notes n WHERE n.user = u.id) AS notes FROM resets r JOIN users u ON u.id = r.user ORDER BY r.id DESC"),
    ])
    return json({ notes: notes.results.map((n) => ({ ...noteOf(n), name: n.name })), users: users.results, resets: resets.results })
  }
  let b
  try {
    b = (await request.json()) ?? {}
  } catch {
    return json({ error: "body" }, 400)
  }
  const id = Number(b.id) || 0
  // A forgotten password, agreed to or refused.
  if (method === "PUT" && typeof b.allow === "boolean") {
    const r = await db.prepare("SELECT * FROM resets WHERE id = ?").bind(id).first()
    if (r && b.allow)
      await db.batch([
        db.prepare("UPDATE users SET salt = ?, hash = ? WHERE id = ?").bind(r.salt, r.hash, r.user),
        db.prepare("DELETE FROM sessions WHERE user = ?").bind(r.user),
        db.prepare("DELETE FROM resets WHERE user = ?").bind(r.user),
      ])
    else await db.prepare("DELETE FROM resets WHERE id = ?").bind(id).run()
    return json({ ok: Boolean(r) })
  }
  if (method === "PUT") {
    if (typeof b.closed === "boolean") await db.prepare("UPDATE notes SET closed = ? WHERE id = ?").bind(b.closed ? 1 : 0, id).run()
    else {
      const reply = typeof b.reply === "string" ? b.reply.trim() : ""
      const refs = (Array.isArray(b.refs) ? b.refs : []).filter((r) => /^[FMA]\d{1,4}$/.test(r)).slice(0, 10)
      if ((!reply && !refs.length) || reply.length > 5000) return json({ error: "body" }, 400)
      await db
        .prepare("UPDATE notes SET reply = ?, refs = ?, replied = ?, seen = 0, closed = 1 WHERE id = ?")
        .bind(reply, JSON.stringify(refs), new Date().toISOString(), id)
        .run()
    }
    return json({ note: noteOf(await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first()) })
  }
  if (method === "DELETE") {
    await db.prepare("DELETE FROM notes WHERE id = ?").bind(id).run()
    return json({ ok: true })
  }
  return json({ error: "method" }, 405)
}
