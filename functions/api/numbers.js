import { dayOf, json, prepare } from "./_db.js"
import { siteOf } from "./_site.js"
import { totals } from "./_totals.js"

const KEEP_MS = 10 * 60e3

/** GET /api/numbers — the numbers the owner chose to show, since the count began. Nothing else leaves here. */
export async function onRequestGet({ env }) {
  if (!env.DB) return json({})
  const db = env.DB
  const { numbers, hidden } = await siteOf(db)
  if (!numbers.length) return json({})
  const kept = JSON.parse((await db.prepare("SELECT v FROM site WHERE k = 'cache'").first("v")) ?? "null")
  if (kept && Date.now() - kept.at < KEEP_MS) return json(kept.out)
  await prepare(db)
  const sum = await totals(db, "")
  const views = (await db.prepare("SELECT ref AS k, SUM(n) AS n FROM views WHERE day <= ? GROUP BY ref ORDER BY n DESC, ref").bind(dayOf()).all()).results
  const out = {}
  if (numbers.includes("visitors")) out.visitors = sum("v")[0]?.n ?? 0
  if (numbers.includes("views")) out.views = views.reduce((s, r) => s + r.n, 0)
  if (numbers.includes("map")) out.countries = sum("country").filter((r) => r.k)
  if (numbers.includes("reads")) out.reads = views.filter((r) => !hidden.includes(r.k)).slice(0, 5)
  await db
    .prepare("INSERT INTO site (k, v) VALUES ('cache', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v")
    .bind(JSON.stringify({ at: Date.now(), out }))
    .run()
  return json(out)
}
