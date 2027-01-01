/**
 * What the owner saves in the admin, in the site's own database. Two rows at
 * most for an item: a draft only he sees, and a live one every visitor gets.
 * `origin` is the item as it was when the edit began, so that edits can be
 * merged into the repository later: tools/bake_edits.py.
 */
let ready = false
export async function prepareEdits(db) {
  if (ready) return
  await db
    .prepare("CREATE TABLE IF NOT EXISTS edits (key TEXT, live INTEGER, saved TEXT, origin TEXT, data TEXT, PRIMARY KEY (key, live)) WITHOUT ROWID")
    .run()
  ready = true
}
export const KEY = /^(F\d{1,4}|M\d{1,4}|(theology|glossary|quiz)-[\w-]{1,60})$/
export const rowOf = (r) => ({ key: r.key, live: r.live === 1, saved: r.saved, from: JSON.parse(r.origin), data: JSON.parse(r.data) })
