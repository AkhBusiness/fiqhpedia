/**
 * Where the site underlines each glossary term, and on which words:
 *   node --experimental-strip-types tools/check_terms.mjs [id…]
 * Read it after adding a term: a word opening the wrong entry shows here.
 */
import { readdirSync, readFileSync } from "node:fs"
import { buildMatcher } from "../lib/glossary-match.ts"

const src = readFileSync(new URL("../lib/fiqh-data.ts", import.meta.url), "utf-8")
const at = src.indexOf("export function normalizeSearch")
const fold = new Function("s", src.slice(src.indexOf("{", at) + 1, src.indexOf("\n}\n", at)))
const LANGS = ["ar", "en", "ru", "es", "uk"]
const root = new URL("../data/content/", import.meta.url)
const { glossary } = JSON.parse(readFileSync(new URL("core.json", root), "utf-8"))
const match = buildMatcher(glossary, LANGS, fold)
const only = process.argv.slice(2)
const hits = {}
const walk = (o, ref) => {
  if (Array.isArray(o)) return o.forEach((x) => walk(x, ref))
  if (!o || typeof o !== "object") return
  if (typeof o.ar === "string") {
    for (const l of LANGS)
      for (const p of match(o[l] ?? "")) {
        if (!p.term) continue
        const e = (((hits[p.term.id] ??= {})[l] ??= {})[fold(p.text)] ??= new Set())
        e.add(ref)
      }
    return
  }
  for (const [k, v] of Object.entries(o)) if (!["sources", "revisionNote", "chapter", "title"].includes(k)) walk(v, ref)
}
for (const kind of ["issues", "articles"])
  for (const f of readdirSync(new URL(kind, root))) walk(JSON.parse(readFileSync(new URL(`${kind}/${f}`, root), "utf-8")), f.slice(0, -5))
for (const t of glossary) {
  if (only.length && !only.includes(t.id)) continue
  console.log(`\n# ${t.id} — ${t.term.ar}`)
  for (const l of LANGS)
    console.log(`  ${l}: ${Object.entries(hits[t.id]?.[l] ?? {}).map(([w, r]) => `${w} (${r.size}: ${[...r].slice(0, 3).join(" ")})`).join(" · ") || "—"}`)
}
