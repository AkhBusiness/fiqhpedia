import { codeOf, dayOf, prepare, saltOf } from "./_db.js"

/**
 * Readers' accounts. A name and a password, nothing else asked: no e-mail, no
 * phone. The browser stretches the password (lib/account.ts) and sends only
 * the result, which is salted and hashed again here: the password itself never
 * reaches the server.
 */
const TABLES = [
  "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, fold TEXT UNIQUE, salt TEXT, hash TEXT, created TEXT, prefs TEXT DEFAULT '{}', saves TEXT DEFAULT '[]')",
  "CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT, until INTEGER) WITHOUT ROWID",
  "CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user)",
  "CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT, kind TEXT, ref TEXT, text TEXT, lang TEXT, sent TEXT, reply TEXT, refs TEXT DEFAULT '[]', replied TEXT, seen INTEGER DEFAULT 0, closed INTEGER DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS notes_user ON notes (user)",
  // A forgotten password: the new one waits here until the owner agrees.
  "CREATE TABLE IF NOT EXISTS resets (id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT, salt TEXT, hash TEXT, text TEXT, sent TEXT)",
  "CREATE INDEX IF NOT EXISTS resets_user ON resets (user)",
]
const COOKIE = "tibyan_user"
const DAYS = 90

let ready = false
export async function prepareUsers(db) {
  await prepare(db)
  if (ready) return
  await db.batch(TABLES.map((t) => db.prepare(t)))
  ready = true
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")
export const random = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)))
export const digest = async (s) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))
export const hashKey = (salt, key) => digest(`${salt}\n${key}`)

/** Two names that look the same are the same name. lib/account.ts has the same rule. */
export const foldName = (name) => name.normalize("NFKC").toLowerCase()
export const goodName = (name) => typeof name === "string" && /^[\p{L}\p{M}\p{N}_.-]{3,20}$/u.test(name.normalize("NFKC"))
/** Nobody may pass for the owner. */
export const isReserved = (name) => /^(admin.*|administrator|moderator|support|tibyan|tebyan|fiqhpedia|[اأ]دمن|تبيان|المشرف|الإدارة|الادارة)$/u.test(foldName(name))

const cookie = (value, age) => `${COOKIE}=${value}; Path=/api; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`
const tokenOf = (request) => (request.headers.get("Cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`))?.[1]

export async function enter(db, user) {
  const token = random()
  const now = Date.now()
  await db.batch([
    db.prepare("INSERT INTO sessions (hash, user, until) VALUES (?, ?, ?)").bind(await digest(token), user, now + DAYS * 86400e3),
    db.prepare("DELETE FROM sessions WHERE until < ?").bind(now),
  ])
  return cookie(token, DAYS * 86400)
}
export async function leave(db, request) {
  const token = tokenOf(request)
  if (token) await db.prepare("DELETE FROM sessions WHERE hash = ?").bind(await digest(token)).run()
  return cookie("", 0)
}
export async function userOf(db, request) {
  const token = tokenOf(request)
  if (!token) return null
  return db
    .prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ? AND s.until > ?")
    .bind(await digest(token), Date.now())
    .first()
}

/** How often one address did this today, this time included. */
export async function often(env, request, what) {
  const day = dayOf()
  const who = `${what}:${await codeOf(await saltOf(env.DB, day), request, true)}`
  const { n } = await env.DB.prepare("INSERT INTO tries (day, code) VALUES (?, ?) ON CONFLICT (day, code) DO UPDATE SET n = n + 1 RETURNING n")
    .bind(day, who)
    .first()
  return { n, forget: () => env.DB.prepare("DELETE FROM tries WHERE day = ? AND code = ?").bind(day, who).run() }
}
