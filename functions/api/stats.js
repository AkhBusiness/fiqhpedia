import { dayOf, json, prepare } from "./_db.js"

const REPO = "AkhBusiness/fiqhpedia"

/**
 * The admin signs in with a GitHub key, so GitHub is asked who it belongs to:
 * only someone who can write to the repository reads the numbers. Checked here,
 * on the server; a check in the page could be skipped.
 */
async function isOwner(request) {
  const auth = request.headers.get("Authorization") ?? ""
  if (!/^Bearer \S{20,300}$/.test(auth)) return false
  const res = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: { Authorization: auth, Accept: "application/vnd.github+json", "User-Agent": "tibyan-admin" },
  })
  if (!res.ok) return false
  return (await res.json()).permissions?.push === true
}

/** GET /api/stats?days=1|7|30 */
export async function onRequestGet({ request, env }) {
  if (!(await isOwner(request))) return json({ error: "auth" }, 401)
  if (!env.DB) return json({ setup: true })
  const asked = Number(new URL(request.url).searchParams.get("days"))
  const days = [1, 7, 30].includes(asked) ? asked : 7
  const from = dayOf(1 - days)
  await prepare(env.DB)
  const q = (sql) => env.DB.prepare(sql).bind(from)
  const [series, reads, misses, schools, langs, total] = (
    await env.DB.batch([
      days === 1
        ? q("SELECT hour AS k, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY hour")
        : q("SELECT day AS k, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY day"),
      q("SELECT ref AS k, SUM(n) AS n FROM views WHERE day >= ? GROUP BY ref ORDER BY n DESC, ref"),
      q("SELECT q AS k, SUM(n) AS n FROM misses WHERE day >= ? GROUP BY q ORDER BY n DESC, MAX(day) DESC LIMIT 20"),
      q("SELECT school AS k, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY school ORDER BY n DESC"),
      q("SELECT lang AS k, COUNT(*) AS n FROM visits WHERE day >= ? GROUP BY lang ORDER BY n DESC"),
      env.DB.prepare("SELECT SUM(n) AS n, MIN(day) AS since FROM views"),
    ])
  ).map((r) => r.results)
  return json({
    days,
    dates: Array.from({ length: days }, (_, i) => dayOf(i + 1 - days)),
    series,
    visitors: series.reduce((s, r) => s + r.n, 0),
    views: reads.reduce((s, r) => s + r.n, 0),
    reads: reads.slice(0, 100),
    misses,
    schools,
    langs,
    total: total[0]?.n ?? 0,
    since: total[0]?.since ?? null,
  })
}
