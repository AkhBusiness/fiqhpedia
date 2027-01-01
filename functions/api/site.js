import { json } from "./_db.js"
import { fromSite, isAdmin } from "./_session.js"
import { NUMBERS, siteOf, prepareSite } from "./_site.js"

/** /api/site — open to read; the owner alone changes it: { ref, hidden?, badge? } or { numbers: [...] } */
export async function onRequest({ request, env }) {
  const { method } = request
  if (method === "GET") {
    const none = { hidden: [], shown: [], badges: {}, numbers: [] }
    try {
      return json(env.DB ? await siteOf(env.DB) : none)
    } catch (e) {
      console.error("site", e)
      return json(none, 500)
    }
  }
  if (method !== "PUT") return json({ error: "method" }, 405)
  if (!fromSite(request)) return json({ error: "origin" }, 403)
  if (!(await isAdmin(request, env))) return json({ error: "session" }, 401)
  if (!env.DB) return json({ error: "db" }, 503)
  let b
  try {
    b = (await request.json()) ?? {}
  } catch {
    return json({ error: "body" }, 400)
  }
  const db = env.DB
  await prepareSite(db)
  if (Array.isArray(b.numbers)) {
    const v = JSON.stringify(NUMBERS.filter((k) => b.numbers.includes(k)))
    await db.batch([
      db.prepare("INSERT INTO site (k, v) VALUES ('numbers', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(v),
      db.prepare("DELETE FROM site WHERE k = 'cache'"),
    ])
  } else if (typeof b.ref === "string" && /^F\d{1,4}$/.test(b.ref)) {
    const jobs = [db.prepare("INSERT OR IGNORE INTO flags (ref) VALUES (?)").bind(b.ref)]
    if ([true, false, null].includes(b.hidden)) jobs.push(db.prepare("UPDATE flags SET hidden = ? WHERE ref = ?").bind(b.hidden === null ? null : b.hidden ? 1 : 0, b.ref))
    if (["new", "revised", "none", null].includes(b.badge)) jobs.push(db.prepare("UPDATE flags SET badge = ? WHERE ref = ?").bind(b.badge, b.ref))
    await db.batch(jobs)
  } else return json({ error: "body" }, 400)
  return json(await siteOf(db))
}
