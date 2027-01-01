/**
 * The visitor counter's store: a D1 database bound to the Pages project as
 * `DB`. The tables create themselves on first use, so the owner's only step is
 * making the database and binding it.
 *
 * What is stored, and nothing else: a per-day visitor code, the language and
 * school, how many times an entry was opened, and searches that found nothing.
 * The code is a hash of the address and browser with a random salt that is
 * thrown away the next day, so yesterday's codes cannot be tied to anyone, nor
 * to today's.
 */
const TABLES = [
  "CREATE TABLE IF NOT EXISTS visits (day TEXT, code TEXT, hour INTEGER, lang TEXT, school TEXT, hits INTEGER DEFAULT 1, PRIMARY KEY (day, code)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS views (day TEXT, ref TEXT, n INTEGER DEFAULT 1, PRIMARY KEY (day, ref)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS misses (day TEXT, q TEXT, lang TEXT, n INTEGER DEFAULT 1, PRIMARY KEY (day, q, lang)) WITHOUT ROWID",
  // One address, one day: how much it has sent. The same kind of code as a visitor's, and dropped the next day.
  "CREATE TABLE IF NOT EXISTS senders (day TEXT, code TEXT, hits INTEGER DEFAULT 1, visitors INTEGER DEFAULT 0, phrases INTEGER DEFAULT 0, PRIMARY KEY (day, code)) WITHOUT ROWID",
  // Admin sign-ins tried from one address today. Dropped the next day.
  "CREATE TABLE IF NOT EXISTS tries (day TEXT, code TEXT, n INTEGER DEFAULT 1, PRIMARY KEY (day, code)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT) WITHOUT ROWID",
]

/** Visit codes and search phrases are dropped after this many days. */
const KEEP_DAYS = 90

let ready = false
export async function prepare(db) {
  if (ready) return
  await db.batch(TABLES.map((t) => db.prepare(t)))
  ready = true
}

/** The date in Riyadh, where the owner reads the numbers. Offset in days. */
export function dayOf(offset = 0) {
  return new Date(Date.now() + 3 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10)
}
export const hourNow = () => new Date(Date.now() + 3 * 3600e3).getUTCHours()

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")

/** Today's salt. The first visit of the day makes it and clears out the old. */
export async function saltOf(db, day) {
  const row = await db.prepare("SELECT salt FROM salts WHERE day = ?").bind(day).first()
  if (row) return row.salt
  const old = dayOf(-KEEP_DAYS)
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)").bind(day, hex(crypto.getRandomValues(new Uint8Array(16)))),
    db.prepare("DELETE FROM salts WHERE day < ?").bind(day),
    db.prepare("DELETE FROM senders WHERE day < ?").bind(day),
    db.prepare("DELETE FROM tries WHERE day < ?").bind(day),
    db.prepare("DELETE FROM visits WHERE day < ?").bind(old),
    db.prepare("DELETE FROM misses WHERE day < ?").bind(old),
  ])
  return (await db.prepare("SELECT salt FROM salts WHERE day = ?").bind(day).first()).salt
}

/** A visitor is an address and a browser; a sender is the address alone. */
export async function codeOf(salt, request, sender = false) {
  const who = `${salt}|${request.headers.get("CF-Connecting-IP") ?? ""}|${sender ? "" : (request.headers.get("User-Agent") ?? "")}`
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(who))).slice(0, 16)
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } })
