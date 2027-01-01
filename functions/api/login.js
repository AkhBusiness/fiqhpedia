import { codeOf, dayOf, json, prepare, saltOf } from "./_db.js"
import { closeSession, fromSite, isAdmin, openSession, passwordOf, same, trouble } from "./_session.js"

/** The owner's user name, exactly so. */
const NAME = "Admin"

/** Wrong passwords allowed from one address in a day. */
const MAX_TRIES = 10

/** Counts a try and says how many that makes. Without a database there is no count; the password's length is the guard. */
async function tried(request, env) {
  if (!env.DB) return { n: 0, forget: async () => {} }
  await prepare(env.DB)
  const day = dayOf()
  const who = await codeOf(await saltOf(env.DB, day), request, true)
  const { n } = await env.DB.prepare("INSERT INTO tries (day, code) VALUES (?, ?) ON CONFLICT (day, code) DO UPDATE SET n = n + 1 RETURNING n")
    .bind(day, who)
    .first()
  return { n, forget: () => env.DB.prepare("DELETE FROM tries WHERE day = ? AND code = ?").bind(day, who).run() }
}

/** GET /api/login — is this browser signed in, and is there a password at all? */
export async function onRequestGet({ request, env }) {
  return json({ in: await isAdmin(request, env), trouble: trouble(env) })
}

/** POST /api/login — { name, password } */
export async function onRequestPost({ request, env }) {
  if (!fromSite(request)) return json({ error: "origin" }, 403)
  if (trouble(env)) return json({ error: "setup" }, 503)
  let name, password
  try {
    ;({ name, password } = await request.json())
  } catch {
    /* answered as a wrong password */
  }
  // Counted before the password is looked at, so tries sent all at once are counted too.
  const { n, forget } = await tried(request, env)
  if (n > MAX_TRIES) return json({ error: "locked" }, 429)
  if (name !== NAME || typeof password !== "string" || password.length > 200 || !(await same(password, passwordOf(env)))) return json({ error: "wrong" }, 401)
  await forget()
  const res = json({ in: true })
  res.headers.append("Set-Cookie", await openSession(env))
  return res
}

/** DELETE /api/login — sign out of this browser. */
export async function onRequestDelete({ request }) {
  if (!fromSite(request)) return json({ error: "origin" }, 403)
  const res = json({ in: false })
  res.headers.append("Set-Cookie", closeSession())
  return res
}
