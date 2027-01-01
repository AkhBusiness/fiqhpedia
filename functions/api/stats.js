import { dayOf, json, prepare } from "./_db.js"
import { isAdmin } from "./_session.js"
import { totals } from "./_totals.js"

/** GET /api/stats?days=1|7|30|365|0 — 0 is since the count began. */
export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "auth" }, 401)
  if (!env.DB) return json({ setup: true })
  const db = env.DB
  const param = new URL(request.url).searchParams.get("days")
  const days = ["0", "1", "7", "30", "365"].includes(param) ? Number(param) : 7
  const today = dayOf()
  // A year is twelve whole months, this one included.
  const year = `${Number(today.slice(0, 4)) - (today.slice(5, 7) === "12" ? 0 : 1)}-${String((Number(today.slice(5, 7)) % 12) + 1).padStart(2, "0")}-01`
  const from = days === 0 ? "" : days === 365 ? year : dayOf(1 - days)
  await prepare(db)
  const sum = await totals(db, from)
  const first = (await db.prepare("SELECT MIN(day) AS d FROM daily").first("d")) ?? today
  const q = (sql) => db.prepare(sql).bind(from)
  const unit = days === 1 ? "hour" : days === 7 || days === 30 ? "day" : days === 365 || first.slice(0, 4) >= String(Number(today.slice(0, 4)) - 1) ? "month" : "year"
  const cut = { day: 10, month: 7, year: 4 }[unit]
  const [series, reads, misses, total] = (
    await db.batch([
      unit === "hour"
        ? q("SELECT hour AS k, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY hour")
        : db
            .prepare(
              `SELECT substr(day, 1, ${cut}) AS k, SUM(n) AS n FROM (
                 SELECT day, n FROM daily WHERE kind = 'v' AND day >= ?1 AND day < ?2
                 UNION ALL SELECT day, COUNT(*) FROM visits WHERE day = ?2 GROUP BY day
               ) GROUP BY 1`,
            )
            .bind(from, today),
      q("SELECT ref AS k, SUM(n) AS n FROM views WHERE day >= ? GROUP BY ref ORDER BY n DESC, ref"),
      q("SELECT q AS k, SUM(n) AS n FROM misses WHERE day >= ? GROUP BY q ORDER BY n DESC, MAX(day) DESC LIMIT 20"),
      db.prepare("SELECT SUM(n) AS n, MIN(day) AS since FROM views"),
    ])
  ).map((r) => r.results)
  const dates = []
  if (unit === "day") for (let i = 1 - days; i <= 0; i++) dates.push(dayOf(i))
  else if (unit !== "hour") {
    const start = days === 365 ? year : first
    let [y, m] = [Number(start.slice(0, 4)), Number(start.slice(5, 7))]
    for (let k; (k = unit === "year" ? String(y) : `${y}-${String(m).padStart(2, "0")}`) <= today.slice(0, cut); ) {
      dates.push(k)
      if (unit === "year") y++
      else if (++m > 12) [y, m] = [y + 1, 1]
    }
  }
  return json({
    days,
    unit,
    dates,
    series,
    visitors: sum("v")[0]?.n ?? 0,
    views: reads.reduce((s, r) => s + r.n, 0),
    reads: reads.slice(0, 100),
    misses,
    schools: sum("school"),
    langs: sum("lang"),
    countries: sum("country"),
    total: total[0]?.n ?? 0,
    since: total[0]?.since ?? null,
  })
}
