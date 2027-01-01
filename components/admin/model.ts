import termsData from "@/data/terms.json"
import chaptersData from "@/data/content/chapters.json"
import { theologyProofs } from "@/lib/theology-data"

export const LANGS = ["ar", "en", "ru", "es", "uk"] as const
export type Lang = (typeof LANGS)[number]
export const LANG_LABEL: Record<Lang, string> = {
  ar: "العربية",
  en: "الإنجليزية",
  ru: "الروسية",
  es: "الإسبانية",
  uk: "الأوكرانية",
}
export type Loc = Record<Lang, string>
export const emptyLoc = (): Loc => ({ ar: "", en: "", ru: "", es: "", uk: "" })

export const SCHOOLS = [
  { key: "hanafi", label: "الحنفي" },
  { key: "maliki", label: "المالكي" },
  { key: "shafii", label: "الشافعي" },
  { key: "hanbali", label: "الحنبلي" },
] as const
export type SchoolKey = (typeof SCHOOLS)[number]["key"]
export const isSchool = (k: unknown): k is SchoolKey => SCHOOLS.some((s) => s.key === k)

export const BOOKS = [
  { id: "iman", label: "أحكام الإيمان" },
  { id: "taharah", label: "الطهارة" },
  { id: "salah", label: "الصلاة" },
  { id: "zakah", label: "الزكاة" },
  { id: "sawm", label: "الصوم" },
  { id: "hajj", label: "الحج والعمرة" },
  { id: "muamalat", label: "المعاملات" },
  { id: "nikah", label: "النكاح" },
  { id: "jinayat", label: "الجنايات" },
]
export const CHAPTERS = chaptersData as Record<string, string[]>

export const GRADES = [
  ["fard", "فرض"],
  ["wajib", "واجب"],
  ["sunnah", "سنة"],
  ["mandub", "مندوب"],
  ["mubah", "مباح"],
  ["makruh", "مكروه"],
  ["haram", "حرام"],
] as const
export const NATURES = [
  ["rukn", "ركن"],
  ["shart", "شرط"],
  ["sabab", "سبب"],
  ["mani", "مانع"],
] as const

export type Item = Record<string, unknown>
export type Kind = "issues" | "articles" | "theology" | "glossary" | "quiz"

/** Issues and articles are a file each; the rest are entries in a shared file. */
export const KINDS: Record<Kind, { label: string; one: string; dir?: string; file?: string; field?: string; canAdd?: boolean }> = {
  issues: { label: "المسائل", one: "مسألة", dir: "data/content/issues", canAdd: true },
  articles: { label: "المقالات", one: "مقالة", dir: "data/content/articles", canAdd: true },
  theology: { label: "البراهين", one: "برهان", file: "data/content/core.json", field: "theology" },
  glossary: { label: "المفردات", one: "مفردة", file: "data/content/core.json", field: "glossary" },
  quiz: { label: "أسئلة الاختبار", one: "سؤال", file: "data/content/quiz.json", field: "questions" },
}

/** The locked book list, by school; and the general works articles cite. */
type Names = { en: string; ru: string; es?: string; uk?: string; school?: string }
const terms = termsData as unknown as { books: Record<string, Names>; works: Record<string, Names> }
const toLoc = ([ar, m]: [string, Names]): Loc => ({ ar, en: m.en, ru: m.ru, es: m.es ?? m.en, uk: m.uk ?? m.ru })
const byName = (a: Loc, b: Loc) => a.ar.localeCompare(b.ar, "ar")
export const WORKS: Loc[] = Object.entries(terms.works).map(toLoc).sort(byName)
export const SCHOOL_BOOKS = Object.fromEntries(
  SCHOOLS.map((s) => [s.key, Object.entries(terms.books).filter(([, m]) => m.school === s.key).map(toLoc).sort(byName)]),
) as Record<SchoolKey, Loc[]>

export const isLoc = (v: unknown): v is Loc => typeof v === "object" && v !== null && !Array.isArray(v) && typeof (v as Loc).ar === "string"

/** What a field is called on screen. Anything not named here is shown by its key. */
const FIELD: Record<string, string> = {
  title: "العنوان",
  summary: "السؤال تحت العنوان",
  excerpt: "النبذة",
  chapter: "الباب",
  grade: "الدرجة",
  nature: "الوصف",
  seq: "الترتيب",
  bookId: "الكتاب",
  answer: "الجواب",
  relatedRefs: "البراهين المرتبطة",
  revisedAt: "تاريخ التعديل",
  heading: "العنوان الفرعي",
  body: "المتن",
  text: "النصّ",
  term: "المصطلح",
  briefDefinition: "التعريف الموجز",
  linguistic: "لغةً",
  legal: "شرعاً",
  tagline: "السطر تحت العنوان",
  conclusion: "النتيجة",
  ref: "موضع الآية",
  question: "السؤال",
  explain: "الشرح بعد الجواب",
  revisionNote: "سبب التعديل",
  sources: "المراجع",
}
const LIST: Record<string, string> = { premises: "المقدّمة", options: "الخيار", sections: "القسم" }

export function fieldLabel(path: (string | number)[]): string {
  const parts: string[] = []
  path.forEach((p, i) => {
    if (typeof p === "number") parts.push(`${LIST[String(path[i - 1])] ?? "رقم"} ${p + 1}`)
    else if (isSchool(p)) parts.push(SCHOOLS.find((s) => s.key === p)!.label)
    else if (FIELD[p]) parts.push(FIELD[p])
    else if (!LIST[p] && !["rulings", "technical", "quran"].includes(p)) parts.push(p)
  })
  return parts.join(" · ")
}

export interface LocAt {
  path: (string | number)[]
  loc: Loc
}

/** Every five-language text in an item, with where it sits. Book names are not text to translate. */
export function locsOf(v: unknown, path: (string | number)[] = []): LocAt[] {
  if (isLoc(v)) return [{ path, loc: v }]
  if (Array.isArray(v)) return v.flatMap((x, i) => locsOf(x, [...path, i]))
  if (typeof v === "object" && v !== null)
    return Object.entries(v).flatMap(([k, x]) => (k === "sources" ? [] : locsOf(x, [...path, k])))
  return []
}

export function setAt<T>(obj: T, path: (string | number)[], value: unknown): T {
  if (!path.length) return value as T
  const [k, ...rest] = path
  const copy = (Array.isArray(obj) ? [...obj] : { ...obj }) as Record<string | number, unknown>
  copy[k] = setAt(copy[k], rest, value)
  return copy as T
}

export const getAt = (obj: unknown, path: (string | number)[]): unknown =>
  path.reduce<unknown>((o, k) => (o as Record<string | number, unknown> | undefined)?.[k], obj)

export const titleOf = (i: Item): string => ((i.title ?? i.term ?? i.question) as Loc | undefined)?.ar ?? ""
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

export interface Problem {
  msg: string
  hard: boolean
  lang?: Lang
}

const CYRILLIC = /[\u0400-\u04FF]/
const NOT_CYRILLIC = /[^\u0400-\u04FF\s\d«»…\-–—.,;:!?()[\]'’ʼʿʾ*_`/\ufdfa\u0301]/
const PENDING = /\b(lorem ipsum|placeholder|coming soon)\b|^\s*قريبا[ًٍ]?\s*$|(?:سيُضاف|سيتوفّر|سيتوفر|متاح)\s+قريبا|قيد الإعداد|نص تجريبي/i
const PENDING_TOKENS = /\b(TODO|TBD|FIXME|XXX)\b/
/** The word ends where no letter follows, in any script: JavaScript's \b knows only ASCII, and "mu'tād" slipped through. */
const AYN = /[A-Za-z]['’‘`ʼ](?!(?:t|s|re|ve|ll|d|m|em)(?![\p{L}\p{N}_]))(?=[A-Za-z])/iu

/** What tools/validate_content.py would refuse, while you type: a hard problem here is a build that fails there. */
function checkTexts(item: Item): Problem[] {
  const p: Problem[] = []
  for (const { path, loc } of locsOf(item)) {
    const where = fieldLabel(path)
    // An article's opening section has no heading, by design.
    const optional = path[path.length - 1] === "heading" && path[path.length - 2] === 0 && LANGS.every((l) => !loc[l]?.trim())
    for (const l of LANGS) {
      const t = loc[l]?.trim() ?? ""
      const say = (msg: string, hard = true) => p.push({ msg: `${where} (${LANG_LABEL[l]}): ${msg}`, hard, lang: l })
      if (!t) {
        if (!optional) say("ناقص")
        continue
      }
      if (t.includes("\ufffd")) say("فيه حرف تالف")
      if (PENDING.test(t) || PENDING_TOKENS.test(t)) say("فيه عبارة «لم يكتمل بعد»")
      if (l === "ar") for (const [bad, good] of [[",", "،"], [";", "؛"], ["?", "؟"]]) if (t.includes(bad)) say(`«${bad}» والصواب «${good}»`)
      if ((l === "en" || l === "es") && AYN.test(t)) say("فاصلة مكان العين أو الهمزة، والصواب ʿ أو ʾ")
      if (l === "es" && t.includes("?") && !t.includes("¿")) say("السؤال الإسباني يبدأ بـ «¿»", false)
      if (l === "ru" || l === "uk") {
        const w = t.split(/\s+/).find((x) => CYRILLIC.test(x) && NOT_CYRILLIC.test(x))
        if (w) say(`حرف لاتيني داخل كلمة: ${w}`)
      }
    }
    if (loc.ru?.trim().length > 40 && loc.ru.trim() === loc.uk?.trim())
      p.push({ msg: `${where}: الأوكرانية نسخة من الروسية`, hard: true, lang: "uk" })
  }
  return p
}

interface Ruling {
  text: Loc
  sources: Loc[]
  grade?: string
  nature?: string
}

export function check(kind: Kind, item: Item): Problem[] {
  const p = checkTexts(item)
  const push = (msg: string, hard = true) => p.push({ msg, hard })
  const sources = (list: Loc[], who: string) => {
    if (!list.length) push(`${who}: بلا مرجع`)
    if (new Set(list.map((s) => s.ar)).size !== list.length) push(`${who}: مرجع مكرّر`)
  }

  if (kind === "issues") {
    if (!/^F\d+$/.test(String(item.ref))) push("الرقم يكون F ثم رقم")
    if (!String(item.id ?? "").trim()) push("المعرّف ناقص")
    if (!(Number(item.seq) >= 1)) push("الترتيب داخل الباب رقم موجب")
    const title = (item.title as Loc).ar.trim()
    const summary = (item.summary as Loc).ar.trim()
    if (/؟/.test(title)) push("العنوان بلا علامة استفهام")
    if (title && (words(title) < 5 || words(title) > 9)) push(`العنوان ${words(title)} كلمة، والمعتاد ٥ إلى ٩`, false)
    if (!(item.chapter as Loc | undefined)?.ar?.trim()) push("اختر الباب")
    if (summary && (words(summary) < 8 || words(summary) > 20)) push(`السؤال ${words(summary)} كلمة، والمعتاد ٨ إلى ٢٠`, false)
    if (summary && !summary.endsWith("؟")) push("السؤال تحت العنوان ينتهي بـ «؟»")
    const rulings = item.rulings as Record<SchoolKey, Ruling>
    const graded = SCHOOLS.filter((s) => rulings[s.key].grade)
    if (graded.length && graded.length < 4)
      push(`الدرجة ناقصة عند: ${SCHOOLS.filter((s) => !rulings[s.key].grade).map((s) => s.label).join("، ")}. إمّا الأربعة أو لا شيء`)
    for (const s of SCHOOLS) {
      const r = rulings[s.key]
      sources(r.sources, s.label)
      if (r.sources.length === 1 || r.sources.length > 3) push(`${s.label}: ${r.sources.length} مراجع، والمعتاد اثنان أو ثلاثة`, false)
      const n = words(r.text.ar)
      if (n && (n < 10 || n > 30)) push(`حكم ${s.label} ${n} كلمة، والمعتاد ١٠ إلى ٣٠`, false)
    }
    if (item.revisedAt && !item.revisionNote) push("«معدّلة» تحتاج سبب التعديل")
  }
  if (kind === "articles") {
    if (!/^M\d+$/.test(String(item.ref))) push("الرقم يكون M ثم رقم")
    if (!String(item.id ?? "").trim()) push("المعرّف ناقص")
    const ids = (item.sections as { id: string }[]).map((s) => s.id.trim())
    if (!ids.length) push("تحتاج قسماً واحداً على الأقل")
    if (ids.some((x) => !x)) push("قسم بلا معرّف")
    if (new Set(ids).size !== ids.length) push("معرّف قسم مكرّر")
    const odd = ((item.relatedRefs as string[]) ?? []).filter((r) => !theologyProofs.some((p) => p.ref === r))
    if (odd.length) push(`لا برهان بهذا الرقم: ${odd.join("، ")}`)
  }
  if (kind === "quiz") {
    const opts = (item.options as Loc[]).map((o) => o.ar.trim())
    if (new Set(opts).size !== opts.length) push("خياران متطابقان")
  }
  if (kind === "glossary") {
    const tech = item.technical as Record<SchoolKey, Ruling> | undefined
    if (tech) for (const s of SCHOOLS) sources(tech[s.key].sources, s.label)
    else sources((item.sources as Loc[]) ?? [], "المفردة")
  }
  return p
}

/** The same place in another version of the item. Sections are matched by their id: a deleted one shifts the rest. */
function twin(path: (string | number)[], now: Item, base: Item): (string | number)[] | null {
  if (path[0] !== "sections") return path
  const id = (now.sections as { id: string }[])[path[1] as number].id
  const at = ((base.sections as { id: string }[]) ?? []).findIndex((s) => s.id === id)
  return at < 0 ? null : ["sections", at, ...path.slice(2)]
}

/**
 * Texts whose Arabic changed while a translation did not. The danger this
 * guards against: a ruling corrected in Arabic and still wrong in Russian.
 */
export function staleOf(base: Item | null, now: Item): { lang: Lang; where: string }[] {
  if (!base) return []
  return locsOf(now).flatMap(({ path, loc }) => {
    const there = twin(path, now, base)
    const was = there && getAt(base, there)
    if (!isLoc(was) || was.ar.trim() === loc.ar.trim()) return []
    return LANGS.filter((l) => l !== "ar" && was[l] === loc[l]).map((lang) => ({ lang, where: fieldLabel(path) }))
  })
}

/**
 * Two people changed the same item since `from`: `mine` in the editor, and
 * `theirs`, already published. Every field only one of them touched keeps that
 * change. Where both did, mine stays and the place is reported, so nothing
 * published is ever undone in silence.
 */
export function merge(from: unknown, mine: unknown, theirs: unknown, path: (string | number)[] = []): { value: unknown; clashes: string[] } {
  if (sameItem(mine, theirs) || sameItem(mine, from)) return { value: theirs, clashes: [] }
  if (sameItem(theirs, from)) return { value: mine, clashes: [] }
  const plain = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
  if (plain(from) && plain(mine) && plain(theirs)) {
    const clashes: string[] = []
    const value: Record<string, unknown> = {}
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const r = merge(from[k], mine[k], theirs[k], [...path, k])
      if (r.value !== undefined) value[k] = r.value
      clashes.push(...r.clashes)
    }
    return { value, clashes }
  }
  if (Array.isArray(from) && Array.isArray(mine) && Array.isArray(theirs) && from.length === mine.length && from.length === theirs.length) {
    const all = mine.map((m, i) => merge(from[i], m, theirs[i], [...path, i]))
    return { value: all.map((r) => r.value), clashes: all.flatMap((r) => r.clashes) }
  }
  const last = path[path.length - 1]
  const inLang = LANGS.includes(last as Lang)
  return { value: mine, clashes: [inLang ? `${fieldLabel(path.slice(0, -1))} (${LANG_LABEL[last as Lang]})` : fieldLabel(path)] }
}

/** Does any text in the item differ from the published one? Grades and references are not text. */
export const sameItem = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/* ------------------------------------------------------------------ */
/* Work in progress, kept in this browser until it is saved or dropped  */
/* ------------------------------------------------------------------ */

const LOCAL = "tibyan-admin-edit:"

/** An edit, and the published item it was made on. Without the second, nobody could tell later what was changed here. */
export interface Work {
  data: Item
  from: Item | null
  /** The newest save of the item when this edit was made. */
  seen?: string | null
}

export function keepLocal(key: string, work: Work | null) {
  try {
    if (work) localStorage.setItem(LOCAL + key, JSON.stringify(work))
    else localStorage.removeItem(LOCAL + key)
  } catch {
    /* storage full or blocked */
  }
}
export function readLocals(): Record<string, Work> {
  const out: Record<string, Work> = {}
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(LOCAL)) continue
      const w = JSON.parse(localStorage.getItem(k) ?? "null")
      if (w?.data) out[k.slice(LOCAL.length)] = w
    }
  } catch {
    /* storage blocked, or a value we did not write */
  }
  return out
}
/** Has anything been written in a new item yet? An empty form is not work to keep. */
export const isWritten = (i: Item) => locsOf(i).some((x) => LANGS.some((l) => x.loc[l]?.trim()))
