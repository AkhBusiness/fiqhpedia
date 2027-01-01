import { dayOf, rollUp } from "./_db.js"

/** Visits since a day, by kind: "v" all of them, "school", "lang", "country". Finished days come summed, today as it stands. */
export async function totals(db, from) {
  const today = dayOf()
  await rollUp(db, today)
  const now = (kind, col) => `SELECT '${kind}' AS kind, ${col} AS k, COUNT(*) AS n FROM visits WHERE day = ?2 GROUP BY 2`
  const { results } = await db
    .prepare(
      `SELECT kind, k, SUM(n) AS n FROM (
         SELECT kind, k, n FROM daily WHERE day >= ?1 AND day < ?2
         UNION ALL ${now("v", "''")} UNION ALL ${now("school", "school")} UNION ALL ${now("lang", "lang")} UNION ALL ${now("country", "COALESCE(country, '')")}
       ) GROUP BY kind, k ORDER BY n DESC, k`,
    )
    .bind(from, today)
    .all()
  return (kind) => results.filter((r) => r.kind === kind && r.n).map(({ k, n }) => ({ k, n }))
}
