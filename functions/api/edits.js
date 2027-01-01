import { json } from "./_db.js"
import { KEY, prepareEdits, rowOf } from "./_edits.js"
import { fromSite, isAdmin } from "./_session.js"

const MAX = 300_000
const item = (v) => typeof v === "object" && v !== null && !Array.isArray(v)

/** /api/edits — the owner's own view: everything saved, drafts included. */
export async function onRequest({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "session" }, 401)
  const { method } = request
  if (method !== "GET" && !fromSite(request)) return json({ error: "origin" }, 403)
  if (!env.DB) return method === "GET" ? json({ db: false, rows: [] }) : json({ error: "db" }, 503)
  const db = env.DB
  await prepareEdits(db)

  if (method === "GET") return json({ db: true, rows: (await db.prepare("SELECT * FROM edits").all()).results.map(rowOf) })

  let b
  try {
    const text = await request.text()
    if (text.length > MAX) return json({ error: "size" }, 413)
    b = JSON.parse(text)
  } catch {
    return json({ error: "body" }, 400)
  }
  if (!KEY.test(b?.key ?? "")) return json({ error: "key" }, 400)

  // { key }: drop the draft. What is live stays.
  if (method === "DELETE") {
    await db.prepare("DELETE FROM edits WHERE key = ? AND live = 0").bind(b.key).run()
    return json({ ok: true })
  }
  // { key, live, from, data, seen }: `seen` is the newest save this browser knew of.
  if (method === "PUT") {
    if (!item(b.data) || !(b.from === null || item(b.from))) return json({ error: "body" }, 400)
    const last = await db.prepare("SELECT MAX(saved) AS saved FROM edits WHERE key = ?").bind(b.key).first("saved")
    if ((last ?? null) !== (b.seen ?? null)) return json({ error: "changed" }, 409)
    const saved = new Date().toISOString()
    const live = b.live ? 1 : 0
    const jobs = [
      db.prepare("INSERT OR REPLACE INTO edits (key, live, saved, origin, data) VALUES (?, ?, ?, ?, ?)").bind(b.key, live, saved, JSON.stringify(b.from), JSON.stringify(b.data)),
    ]
    if (live) jobs.push(db.prepare("DELETE FROM edits WHERE key = ? AND live = 0").bind(b.key))
    await db.batch(jobs)
    return json({ saved })
  }
  return json({ error: "method" }, 405)
}
