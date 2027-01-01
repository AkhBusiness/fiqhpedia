import { json } from "./_db.js"
import { KEY, prepareEdits, rowOf } from "./_edits.js"

/** GET /api/live[?key=F54] — published edits, open to all: they are the site's own text. */
export async function onRequestGet({ request, env }) {
  const key = new URL(request.url).searchParams.get("key")
  if (key !== null && !KEY.test(key)) return json({ rows: [] }, 400)
  let rows = []
  try {
    if (env.DB) {
      await prepareEdits(env.DB)
      const q = key
        ? env.DB.prepare("SELECT * FROM edits WHERE live = 1 AND key = ?").bind(key)
        : env.DB.prepare("SELECT * FROM edits WHERE live = 1")
      rows = (await q.all()).results.map(rowOf)
    }
  } catch (e) {
    // The page already holds the last built text; a reader never sees this fail.
    console.error("live", e)
  }
  return json({ rows })
}
