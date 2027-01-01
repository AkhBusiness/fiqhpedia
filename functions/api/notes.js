import { json } from "./_db.js"
import { fromSite } from "./_session.js"
import { prepareUsers, userOf } from "./_users.js"

/** One reader, one day. */
const MAX_A_DAY = 10
export const noteOf = (n) => ({
  id: n.id, kind: n.kind, ref: n.ref, text: n.text, lang: n.lang, sent: n.sent,
  reply: n.reply, refs: JSON.parse(n.refs), replied: n.replied, seen: n.seen === 1, closed: n.closed === 1,
})

/** /api/notes — a reader's own questions and messages, and the answers to them. */
export async function onRequest({ request, env }) {
  if (!env.DB) return json({ error: "server" }, 503)
  const { method } = request
  if (method !== "GET" && !fromSite(request)) return json({ error: "origin" }, 403)
  const db = env.DB
  await prepareUsers(db)
  const me = await userOf(db, request)
  if (!me) return json({ error: "session" }, 401)

  if (method === "GET") {
    const { results } = await db.prepare("SELECT * FROM notes WHERE user = ? ORDER BY id DESC LIMIT 200").bind(me.id).all()
    return json({ notes: results.map(noteOf) })
  }
  let b
  try {
    const text = await request.text()
    if (text.length > 12_000) return json({ error: "long" }, 413)
    b = JSON.parse(text) ?? {}
  } catch {
    return json({ error: "body" }, 400)
  }
  if (method === "POST") {
    const text = typeof b.text === "string" ? b.text.trim() : ""
    if (!["question", "message", "report"].includes(b.kind) || !["ar", "en", "ru", "es", "uk"].includes(b.lang) || text.length < 3) return json({ error: "body" }, 400)
    if (text.length > 2000) return json({ error: "long" }, 413)
    const since = new Date(Date.now() - 86400e3).toISOString()
    const today = await db.prepare("SELECT COUNT(*) AS n FROM notes WHERE user = ? AND sent > ?").bind(me.id, since).first("n")
    if (today >= MAX_A_DAY) return json({ error: "many" }, 429)
    const ref = typeof b.ref === "string" && /^[FMA]\d{1,4}$/.test(b.ref) ? b.ref : null
    const made = await db
      .prepare("INSERT INTO notes (user, kind, ref, text, lang, sent) VALUES (?, ?, ?, ?, ?, ?) RETURNING *")
      .bind(me.id, b.kind, ref, text, b.lang, new Date().toISOString())
      .first()
    return json({ note: noteOf(made) })
  }
  // An answer has been opened.
  if (method === "PUT") {
    await db.prepare("UPDATE notes SET seen = 1 WHERE user = ? AND id = ?").bind(me.id, Number(b.id) || 0).run()
    return json({ ok: true })
  }
  if (method === "DELETE") {
    await db.prepare("DELETE FROM notes WHERE user = ? AND id = ?").bind(me.id, Number(b.id) || 0).run()
    return json({ ok: true })
  }
  return json({ error: "method" }, 405)
}
