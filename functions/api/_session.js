/**
 * The admin's sign-in: one secret in the Cloudflare project, ADMIN_PASS.
 *
 * A session is an expiry date signed with a key made from the password, in a
 * cookie that page scripts cannot read. Nothing is stored for it, and changing
 * the password signs every device out.
 */
const COOKIE = "tibyan_admin"
const DAYS = 30
/** Long enough that guessing it online is hopeless, database or not. */
const MIN_PASSWORD = 12

const bytes = (s) => new TextEncoder().encode(s)
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")

async function sign(key, text) {
  const k = await crypto.subtle.importKey("raw", bytes(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  return hex(await crypto.subtle.sign("HMAC", k, bytes(text)))
}

/** Both sides are signed with a fresh key first, so timing says nothing about either. */
export async function same(a, b) {
  const key = hex(crypto.getRandomValues(new Uint8Array(32)))
  return (await sign(key, a)) === (await sign(key, b))
}

export const passwordOf = (env) => env.ADMIN_PASS || env.ADMIN_PASSWORD || ""
/** What is wrong with the password as set up: "none", "short", or nothing. */
export function trouble(env) {
  const p = passwordOf(env)
  return !p ? "none" : p.length < MIN_PASSWORD ? "short" : null
}

const cookie = (name, value, age) => `${name}=${value}; Path=/api; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`
const read = (request, name) => (request.headers.get("Cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`))?.[1] ?? ""

export async function openSession(env) {
  const until = String(Date.now() + DAYS * 86400e3)
  return cookie(COOKIE, `${until}.${await sign(passwordOf(env), until)}`, DAYS * 86400)
}
export const closeSession = () => cookie(COOKIE, "", 0)

export async function isAdmin(request, env) {
  if (trouble(env)) return false
  const [, until, mark] = read(request, COOKIE).match(/^(\d+)\.([0-9a-f]{64})$/) ?? []
  if (!until || Number(until) < Date.now()) return false
  return same(mark, await sign(passwordOf(env), until))
}

/** A request that changes something must come from the site's own pages. */
export const fromSite = (request) => request.headers.get("Origin") === new URL(request.url).origin
