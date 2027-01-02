/**
 * Finds the glossary's terms inside a text. Pure, so that the whole site's
 * text can be run through it: tools/check_terms.mjs.
 *
 * A term with `forms` is found by those and nothing else: whole words or
 * phrases, per language, as the texts have them. Without them the matcher
 * works from the term's own name, each of its words included — which is how
 * «تثليث غسل الأعضاء» came to open the entry on the Trinity. Every new term
 * carries `forms`. «يجب [الغسل]» is found by the whole phrase and underlined
 * on the bracketed words alone.
 */
export interface Matchable {
  id: string
  term: Record<string, string>
  forms?: Record<string, string[]>
}
export interface Piece<T> {
  text: string
  term?: T
}

/** Arabic verb forms of a term's root: a ruling says تقضي far more often than القضاء. */
const AR_VERB_STEMS: Record<string, string> = { qada: "قض", tahur: "طهر" }

/**
 * Endings that Russian and Ukrainian nouns and adjectives take when they are
 * declined. The glossary holds each term in the nominative, the prose in
 * whatever case the sentence needs.
 */
const SLAVIC_ENDINGS = [
  "ами", "ями", "ові", "еві", "ах", "ях", "ам", "ям", "ов", "ев", "ів", "їв",
  "ий", "ій", "ые", "ые", "их", "іх", "ым", "им", "ім", "ой", "ей", "ею", "ою",
  "а", "я", "у", "ю", "е", "є", "и", "і", "ы", "о", "ь",
]

/** The invariant head of a Slavic word: enough to match across cases. */
function slavicStem(w: string): string {
  for (const e of SLAVIC_ENDINGS) {
    if (w.length - e.length >= 4 && w.endsWith(e)) return w.slice(0, -e.length)
  }
  return w
}

const GENERIC_QUALIFIERS = new Set([
  "чисте", "чистое", "чистий", "чистый",
  "збережена", "збережений", "хранимая", "хранимый",
  "старий", "новий", "старый", "новый",
  "святий", "святой", "великий", "велика",
])

// Leading Arabic clitics: definite article + conjunction/preposition combos.
const AR_PREFIXES = ["وبال", "فبال", "بال", "كال", "فال", "وال", "ولل", "فلل", "لل", "ال", "و", "ف", "ب", "ك", "ل"]
/** Phrases that hold a term's word in another sense: the Sunnah as a source, a year, and the like. */
const PLAIN = ["الكتاب والسنة", "القرآن والسنة", "أهل السنة", "أيام السنة", "السنة الصحيحة", "ثبوته في السنة", "مولى الموالاة", "مولى موالاة", "mawlā al-muwālāh", "мауля аль-мувалят"]
/** The longest phrase in `forms`, in words. */
const MAX_WORDS = 5

export function buildMatcher<T extends Matchable>(glossary: T[], langs: readonly string[], fold: (s: string) => string) {
  /* Search normalisation, plus the Arabic case endings it keeps: a ruling
     writes طهوراً with its tanwīn, and the entry is الطهور. */
  const normalize = (s: string) => fold(s).replace(/[\u064B-\u0652]/g, "").replace(/[اًٌٍ]$/, "")
  const phrase = (s: string) => fold(s).split(" ").map(normalize).filter(Boolean).join(" ")

  const words: Record<string, T> = {}
  const phrases: Record<string, { term: T; from: number; to: number }> = {}
  const stems: Record<string, T> = {}
  const add = (k: string, t: T) => {
    if (k.length >= 3 && !(k in words)) words[k] = t
  }
  for (const t of glossary) {
    for (const f of langs.flatMap((l) => t.forms?.[l] ?? [])) {
      const k = phrase(f)
      const raw = f.split(" ")
      const from = raw.findIndex((w) => w.startsWith("["))
      const to = raw.findIndex((w) => w.endsWith("]"))
      if (k && !(k in phrases)) phrases[k] = { term: t, from: Math.max(0, from), to: to < 0 ? raw.length - 1 : to }
    }
  }
  const plain = Object.fromEntries(PLAIN.map((p) => [phrase(p), true]))
  const named = glossary.filter((t) => !t.forms)
  // Full names first, for every entry, so that a bare word never takes
  // precedence over an entry whose own name it is.
  for (const t of named) for (const l of langs) add(normalize(t.term[l]), t)
  for (const t of named) {
    for (const w of normalize(t.term.ar).split(/\s+و?/).filter(Boolean)) {
      add(w, t)
      if (w.startsWith("ال")) add(w.slice(2), t)
    }
    for (const l of ["ru", "uk"]) {
      const all = normalize(t.term[l]).split(/[\s,]+/).filter(Boolean)
      for (const w of all) {
        // Short words are skipped: their stems collide across unrelated terms.
        if (w.length < 5 || (all.length > 1 && GENERIC_QUALIFIERS.has(w))) continue
        const stem = slavicStem(w)
        if (!(stem in stems)) stems[stem] = t
      }
    }
  }
  const byId = new Map(glossary.map((t) => [t.id, t]))

  /** Looks a key up as it stands, then without what Arabic attaches to its front. */
  const find = <V,>(key: string, index: Record<string, V>): V | undefined => {
    if (index[key]) return index[key]
    for (const p of AR_PREFIXES) {
      if (key.startsWith(p) && key.length - p.length >= 2 && index[key.slice(p.length)]) return index[key.slice(p.length)]
    }
    return undefined
  }
  const word = (raw: string): T | undefined => {
    const key = normalize(raw)
    if (!key) return undefined
    const direct = find(key, words)
    if (direct) return direct
    if (/^[\u0621-\u064A]+$/.test(key) && key.length >= 4) {
      for (const [id, stem] of Object.entries(AR_VERB_STEMS)) {
        if (/^[يتنأ]/.test(key) && key.slice(1).startsWith(stem) && byId.has(id)) return byId.get(id)
      }
    }
    return /[\u0400-\u04FF]/.test(key) ? stems[slavicStem(key)] : undefined
  }

  return (text: string): Piece<T>[] => {
    const parts = text.split(/(\s+)/)
    const out: Piece<T>[] = []
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i].trim()) {
        out.push({ text: parts[i] })
        continue
      }
      let end = i
      let term: T | undefined
      let skip = false
      let from = 0
      let to = 0
      // The longest phrase that starts here; it does not run past a comma or a full stop.
      let last = i
      while (last + 2 < parts.length && last < i + 2 * (MAX_WORDS - 1) && !/[.,;:!؟?،؛)»"]$/.test(parts[last])) last += 2
      for (let j = last; j >= i && !term && !skip; j -= 2) {
        const key = phrase(parts.slice(i, j + 1).join(""))
        const hit = phrase(parts[i]) ? find(key, phrases) : undefined
        term = hit?.term
        if (hit) [from, to] = [i + 2 * hit.from, Math.min(j, i + 2 * hit.to)]
        skip = !term && Boolean(find(key, plain))
        end = j
      }
      if (!term && !skip) {
        end = i
        term = word(parts[i])
        from = to = i
      }
      if (!term) out.push({ text: parts.slice(i, end + 1).join("") })
      else {
        if (from > i) out.push({ text: parts.slice(i, from).join("") })
        out.push({ text: parts.slice(from, to + 1).join(""), term })
        if (to < end) out.push({ text: parts.slice(to + 1, end + 1).join("") })
      }
      i = end
    }
    return out
  }
}
