import { json } from "./_db.js"
import { fromSite, same } from "./_session.js"
import { enter, foldName, goodName, hashKey, isReserved, leave, often, prepareUsers, random, userOf } from "./_users.js"

const MAX_ENTER = 30
const MAX_JOIN = 20
const MAX_RESET = 5
/** Waiting for one account at once. */
const MAX_WAITING = 3
const isKey = (k) => typeof k === "string" && /^[0-9a-f]{64}$/.test(k)

async function publicUser(db, u) {
  const unread = await db.prepare("SELECT COUNT(*) AS n FROM notes WHERE user = ? AND replied IS NOT NULL AND seen = 0").bind(u.id).first("n")
  const reset = await db.prepare("SELECT COUNT(*) AS n FROM resets WHERE user = ?").bind(u.id).first("n")
  return { reset: reset > 0, name: u.name, created: u.created, prefs: JSON.parse(u.prefs), saves: JSON.parse(u.saves), unread }
}

function cleanPrefs(p) {
  const out = {}
  if (["light", "dark"].includes(p?.theme)) out.theme = p.theme
  if (["ar", "en", "ru", "es", "uk"].includes(p?.lang)) out.lang = p.lang
  const S = ["hanafi", "maliki", "shafii", "hanbali"]
  const f = p?.filter
  if (f?.mode === "all") out.filter = { mode: "all" }
  if (f?.mode === "single" && S.includes(f.school)) out.filter = { mode: "single", school: f.school }
  if (f?.mode === "dual" && Array.isArray(f.schools) && f.schools.length === 2 && f.schools.every((s) => S.includes(s))) out.filter = { mode: "dual", schools: f.schools }
  return out
}

/** /api/account — who is signed in; joining, entering, leaving; what the account keeps. */
export async function onRequest({ request, env }) {
  const { method } = request
  if (!env.DB) return method === "GET" ? json({ user: null }) : json({ error: "server" }, 503)
  if (method !== "GET" && !fromSite(request)) return json({ error: "origin" }, 403)
  const db = env.DB
  await prepareUsers(db)
  const me = await userOf(db, request)
  if (method === "GET") return json({ user: me && (await publicUser(db, me)) })

  let b
  try {
    const text = await request.text()
    if (text.length > 60_000) return json({ error: "body" }, 413)
    b = JSON.parse(text) ?? {}
  } catch {
    return json({ error: "body" }, 400)
  }

  if (method === "POST") {
    if (b.action === "leave") {
      const res = json({ user: null })
      res.headers.append("Set-Cookie", await leave(db, request))
      return res
    }
    if (!goodName(b.name) || !isKey(b.key)) return json({ error: "name" }, 400)
    const fold = foldName(b.name)
    let user
    if (b.action === "join") {
      if (isReserved(b.name)) return json({ error: "taken" }, 409)
      if ((await often(env, request, "join")).n > MAX_JOIN) return json({ error: "locked" }, 429)
      const salt = random(16)
      const made = await db
        .prepare("INSERT INTO users (id, name, fold, salt, hash, created) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (fold) DO NOTHING RETURNING *")
        .bind(random(12), b.name.normalize("NFKC"), fold, salt, await hashKey(salt, b.key), new Date().toISOString())
        .first()
      if (!made) return json({ error: "taken" }, 409)
      user = made
    } else if (b.action === "enter") {
      const { n, forget } = await often(env, request, "enter")
      if (n > MAX_ENTER) return json({ error: "locked" }, 429)
      user = await db.prepare("SELECT * FROM users WHERE fold = ?").bind(fold).first()
      const right = await same(await hashKey(user?.salt ?? "", b.key), user?.hash ?? "")
      if (!user) return json({ error: "wrong" }, 401)
      if (!right) {
        const { results } = await db.prepare("SELECT salt, hash FROM resets WHERE user = ?").bind(user.id).all()
        for (const r of results) if (await same(await hashKey(r.salt, b.key), r.hash)) return json({ error: "pending" }, 401)
        return json({ error: "wrong" }, 401)
      }
      await forget()
    } else if (b.action === "reset") {
      if ((await often(env, request, "reset")).n > MAX_RESET) return json({ error: "locked" }, 429)
      const text = typeof b.text === "string" ? b.text.trim().slice(0, 500) : ""
      const owner = await db.prepare("SELECT id FROM users WHERE fold = ?").bind(fold).first("id")
      if (!owner) return json({ error: "noname" }, 404)
      const waiting = await db.prepare("SELECT COUNT(*) AS n FROM resets WHERE user = ?").bind(owner).first("n")
      if (waiting >= MAX_WAITING) return json({ error: "waiting" }, 429)
      const salt = random(16)
      await db
        .prepare("INSERT INTO resets (user, salt, hash, text, sent) VALUES (?, ?, ?, ?, ?)")
        .bind(owner, salt, await hashKey(salt, b.key), text, new Date().toISOString())
        .run()
      return json({ ok: true })
    } else return json({ error: "body" }, 400)
    const res = json({ user: await publicUser(db, user) })
    res.headers.append("Set-Cookie", await enter(db, user.id))
    return res
  }

  if (!me) return json({ error: "session" }, 401)
  if (method === "PUT") {
    // Signed in, so the password was not forgotten: whoever asked is turned away.
    if (b.reset === false) await db.prepare("DELETE FROM resets WHERE user = ?").bind(me.id).run()
    if (b.prefs) await db.prepare("UPDATE users SET prefs = ? WHERE id = ?").bind(JSON.stringify(cleanPrefs(b.prefs)), me.id).run()
    if (Array.isArray(b.saves)) {
      const saves = [...new Set(b.saves.filter((s) => typeof s === "string" && /^[\w-]{1,40}$/.test(s)))].slice(0, 1000)
      await db.prepare("UPDATE users SET saves = ? WHERE id = ?").bind(JSON.stringify(saves), me.id).run()
    }
    return json({ ok: true })
  }

  // Changing the password and deleting the account both ask for it again.
  if (!isKey(b.key)) return json({ error: "body" }, 400)
  const { n, forget } = await often(env, request, "enter")
  if (n > MAX_ENTER) return json({ error: "locked" }, 429)
  if (!(await same(await hashKey(me.salt, b.key), me.hash))) return json({ error: "wrong" }, 403)
  await forget()
  if (method === "PATCH") {
    if (!isKey(b.next)) return json({ error: "body" }, 400)
    const salt = random(16)
    await db.batch([
      db.prepare("UPDATE users SET salt = ?, hash = ? WHERE id = ?").bind(salt, await hashKey(salt, b.next), me.id),
      db.prepare("DELETE FROM sessions WHERE user = ?").bind(me.id),
      db.prepare("DELETE FROM resets WHERE user = ?").bind(me.id),
    ])
    const res = json({ ok: true })
    res.headers.append("Set-Cookie", await enter(db, me.id))
    return res
  }
  if (method === "DELETE") {
    await db.batch(["notes WHERE user", "resets WHERE user", "sessions WHERE user", "users WHERE id"].map((t) => db.prepare(`DELETE FROM ${t} = ?`).bind(me.id)))
    const res = json({ user: null })
    res.headers.append("Set-Cookie", await leave(db, request))
    return res
  }
  return json({ error: "method" }, 405)
}
