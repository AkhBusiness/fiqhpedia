import { codeOf, dayOf, hourNow, prepare, saltOf } from "./_db.js"

const LANGS = ["ar", "en", "ru", "es", "uk"]
const SCHOOLS = ["hanafi", "maliki", "shafii", "hanbali"]
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python/i
/**
 * One address, one day. Generous, because a mosque or a phone company puts many
 * readers behind one address; low enough that a script cannot fill the numbers.
 */
const MAX_HITS = 2000
const MAX_VISITORS = 60
const MAX_PHRASES = 30

const done = () => new Response(null, { status: 204 })

/** Something a reader typed that looks like a phone, an e-mail or a link is not kept. */
function phrase(q) {
  if (typeof q !== "string") return null
  const s = q.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase()
  if (s.length < 3 || s.length > 60) return null
  if (/@|https?:|www\.|\p{Nd}(?:[\s.()+\-]*\p{Nd}){5,}/u.test(s)) return null
  return s
}

/** An entry is counted only if the site has a page for it. */
async function exists(env, request, ref) {
  if (!env.ASSETS) return true
  const section = { F: "fiqh", M: "articles", A: "aqidah" }[ref[0]]
  return (await env.ASSETS.fetch(new URL(`/ar/${section}/${ref}`, request.url))).ok
}

/** POST /api/hit — { lang, school, ref? } for a page, { lang, miss } for a search that found nothing. */
export async function onRequestPost({ request, env }) {
  if (!env.DB) return done()
  const origin = request.headers.get("Origin")
  if (origin !== new URL(request.url).origin) return done()
  if (BOT.test(request.headers.get("User-Agent") ?? "bot")) return done()
  let b
  try {
    const text = await request.text()
    if (text.length > 500) return done()
    b = JSON.parse(text)
  } catch {
    return done()
  }
  if (!b || !LANGS.includes(b.lang)) return done()
  const school = SCHOOLS.includes(b.school) ? b.school : ""
  const ref = typeof b.ref === "string" && /^[FMA]\d{1,4}$/.test(b.ref) ? b.ref : null
  const miss = phrase(b.miss)
  // The country alone, as Cloudflare reads it from the address. XX and T1 mean it does not know.
  const at = request.cf?.country ?? request.headers.get("CF-IPCountry") ?? ""
  const country = /^[A-Z]{2}$/.test(at) && at !== "XX" ? at : null

  try {
    const db = env.DB
    await prepare(db)
    const day = dayOf()
    const salt = await saltOf(db, day)
    const sender = await codeOf(salt, request, true)
    const sent = await db
      .prepare("INSERT INTO senders (day, code) VALUES (?, ?) ON CONFLICT (day, code) DO UPDATE SET hits = hits + 1 RETURNING hits, visitors, phrases")
      .bind(day, sender)
      .first()
    if (sent.hits > MAX_HITS) return done()
    const more = (column) => db.prepare(`UPDATE senders SET ${column} = ${column} + 1 WHERE day = ? AND code = ?`).bind(day, sender)

    const code = await codeOf(salt, request)
    const known = await db.prepare("SELECT 1 FROM visits WHERE day = ? AND code = ?").bind(day, code).first()
    if (!known && sent.visitors >= MAX_VISITORS) return done()
    const jobs = [
      db
        .prepare(
          `INSERT INTO visits (day, code, hour, lang, school, country) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (day, code) DO UPDATE SET hits = hits + 1, lang = excluded.lang, country = COALESCE(excluded.country, country),
             school = CASE WHEN excluded.school = '' THEN school ELSE excluded.school END`,
        )
        .bind(day, code, hourNow(), b.lang, school, country),
    ]
    if (!known) jobs.push(more("visitors"))
    if (miss && sent.phrases < MAX_PHRASES)
      jobs.push(
        db.prepare("INSERT INTO misses (day, q, lang) VALUES (?, ?, ?) ON CONFLICT (day, q, lang) DO UPDATE SET n = n + 1").bind(day, miss, b.lang),
        more("phrases"),
      )
    else if (ref && (await exists(env, request, ref)))
      jobs.push(db.prepare("INSERT INTO views (day, ref) VALUES (?, ?) ON CONFLICT (day, ref) DO UPDATE SET n = n + 1").bind(day, ref))
    await db.batch(jobs)
  } catch (e) {
    // Counting must never be something a reader notices.
    console.error("hit", e)
  }
  return done()
}
