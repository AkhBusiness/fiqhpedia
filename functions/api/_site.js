/**
 * What the owner switches on the live site without a new version: an issue
 * hidden or shown, its label, and which numbers readers may see.
 */
let ready = false
export async function prepareSite(db) {
  if (ready) return
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS flags (ref TEXT PRIMARY KEY, hidden INTEGER, badge TEXT) WITHOUT ROWID"),
    db.prepare("CREATE TABLE IF NOT EXISTS site (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID"),
  ])
  ready = true
}
export const NUMBERS = ["visitors", "views", "map", "reads"]
export async function siteOf(db) {
  await prepareSite(db)
  const [flags, numbers] = await db.batch([
    db.prepare("SELECT * FROM flags WHERE hidden IS NOT NULL OR badge IS NOT NULL"),
    db.prepare("SELECT v FROM site WHERE k = 'numbers'"),
  ])
  const pick = (f) => flags.results.filter(f).map((r) => r.ref)
  return {
    hidden: pick((r) => r.hidden === 1),
    // Hidden in the files, and shown by the owner since: tools/bake_edits.py carries it over.
    shown: pick((r) => r.hidden === 0),
    badges: Object.fromEntries(flags.results.filter((r) => r.badge).map((r) => [r.ref, r.badge])),
    numbers: JSON.parse(numbers.results[0]?.v ?? "[]"),
  }
}
