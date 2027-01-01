"use client"

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import {
  AlertTriangle,
  BarChart3,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  ListChecks,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react"
import { useAppState } from "@/components/app-state"
import { BrandMark } from "@/components/brand-mark"
import { Modal } from "@/components/modal"
import { ThemeSwitch } from "@/components/site-header"
import { btn, btnGold, EditCtx, input } from "@/components/admin/fields"
import { blankItem, type ChapterRow, ItemForm } from "@/components/admin/forms"
import { builtList, builtRefs, type Draft, dropDraft, loadSaved, NO_DB, readBuilt, readPublished, saveEdit, SIGNED_OUT } from "@/components/admin/store"
import {
  check,
  emptyLoc,
  getAt,
  type Item,
  isWritten,
  keepLocal,
  type Kind,
  KINDS,
  type Lang,
  LANG_LABEL,
  LANGS,
  type Loc,
  locsOf,
  merge,
  readLocals,
  sameItem,
  setAt,
  staleOf,
  titleOf,
  type Work,
} from "@/components/admin/model"
import { type InboxData, InboxView, loadInbox, UsersView } from "@/components/admin/inbox"
import { type Badge, NO_STATE, type NumberKey, type SiteState } from "@/components/site-state"
import { api } from "@/lib/account"
import { StatsView } from "@/components/admin/stats"
import { ADMIN_MARK } from "@/lib/count"
import { isBaked } from "@/lib/live"
import { displayRef, isRecentlyAdded, isRecentlyRevised } from "@/lib/fiqh-data"

const Preview = dynamic(() => import("@/components/admin/preview").then((m) => m.Preview))

type View = "stats" | "inbox" | "users" | Kind
const NAV: { key: View; label: string; Icon: typeof BookOpen }[] = [
  { key: "stats", label: "الإحصائيات", Icon: BarChart3 },
  { key: "issues", label: "المسائل", Icon: BookOpen },
  { key: "articles", label: "المقالات", Icon: FileText },
  { key: "theology", label: "البراهين", Icon: Sparkles },
  { key: "glossary", label: "المفردات", Icon: BookMarked },
  { key: "quiz", label: "أسئلة الاختبار", Icon: ListChecks },
  { key: "inbox", label: "الأسئلة والرسائل", Icon: Mail },
  { key: "users", label: "المسجّلون", Icon: Users },
]

/** One line in a list. */
interface Entry {
  /** Unique across kinds, and the draft's file name: F54, M1, glossary-hadath. */
  key: string
  ref: string
  title: string
  revised?: boolean
  /** Revised in the last month: worth a mark in the list. */
  recent?: boolean
  hidden?: boolean
  search: string
}
/** The item open in the editor. */
interface Open {
  kind: Kind
  key: string
  /** As published; null when it never was. */
  base: Item | null
  /** The key its draft was saved under, when the number had to change. */
  was?: string
  /** The newest save of it that this editor has seen. The server refuses to write over a newer one. */
  seen: string | null
  /** As last saved, published or draft. What "unsaved" is measured against. */
  saved: Item | null
  now: Item
}
interface Index {
  issues: (Item & { ref: string; bookId: string; id: string; chapter?: Loc; revisedAt?: string })[]
  articles: (Item & { ref: string; chapter?: Loc })[]
}

const OFFLINE = "لم يتمّ الطلب. تأكد من الإنترنت وحاول مرة ثانية."
const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)
const numOf = (s: string) => parseInt(s.replace(/\D/g, ""), 10) || 0
const fold = (s: string) => s.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase()
const says = (e: unknown) => (e instanceof Error ? e.message : "حدث خطأ غير متوقّع")
const entryOf = (kind: Kind, i: Item): Entry => {
  const filed = Boolean(KINDS[kind].dir)
  const ref = filed || kind === "theology" ? displayRef(String(i.ref), "ar") : kind === "quiz" ? displayRef(String(i.ref), "ar") : ""
  return {
    key: filed ? String(i.ref) : `${kind}-${i.id}`,
    ref,
    title: titleOf(i),
    revised: Boolean(i.revisedAt),
    recent: Date.parse(String(i.revisedAt ?? "")) > Date.now() - 30 * 86400e3,
    hidden: Boolean(i.draft),
    search: fold(`${ref} ${i.ref ?? ""} ${i.id} ${titleOf(i)} ${(i.chapter as Loc | undefined)?.ar ?? ""}`),
  }
}

export function AdminApp() {
  const { theme, setTheme } = useAppState()
  const [state, setState] = useState<"wait" | "in" | "out">("wait")
  const [trouble, setTrouble] = useState<"none" | "short" | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.classList.toggle("light", theme === "light")
  }, [theme])
  useEffect(() => {
    try {
      localStorage.removeItem("tibyan-admin-token")
    } catch {
      /* storage blocked */
    }
    fetch("/api/login", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setTrouble(d.trouble)
        setState(d.in ? "in" : "out")
        markBrowser(d.in)
      })
      .catch(() => {
        setError("الخادم لا يردّ الآن. تأكد من الإنترنت وحدّث الصفحة.")
        setState("out")
      })
  }, [])

  const themeSwitch = <ThemeSwitch lang="ar" theme={theme} onThemeToggle={() => setTheme(theme === "dark" ? "light" : "dark")} className="w-fit" />
  if (state === "wait") return <div className="min-h-dvh bg-background" />
  if (state === "out")
    return (
      <SignIn
        setup={trouble}
        trouble={error}
        themeSwitch={themeSwitch}
        onIn={() => {
          markBrowser(true)
          setState("in")
        }}
      />
    )
  return (
    <Workbench
      themeSwitch={themeSwitch}
      onOut={() => {
        void fetch("/api/login", { method: "DELETE" }).finally(() => {
          markBrowser(false)
          setState("out")
        })
      }}
    />
  )
}

/** The owner's own visits are not counted: lib/count.ts looks for this mark. */
function markBrowser(on: boolean) {
  try {
    if (on) localStorage.setItem(ADMIN_MARK, "1")
    else localStorage.removeItem(ADMIN_MARK)
  } catch {
    /* storage blocked */
  }
}

function SignIn({ setup, trouble, onIn, themeSwitch }: { setup: "none" | "short" | null; trouble: string | null; onIn: () => void; themeSwitch: ReactNode }) {
  const [name, setName] = useState("")
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(trouble)
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background p-4 text-foreground">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-card">
        <div className="dark zellige flex items-center gap-3 p-6 text-foreground">
          <BrandMark className="size-12" />
          <div>
            <h1 className="text-2xl font-bold text-white">تبيان</h1>
            <p className="text-base text-muted-foreground">لوحة الإدارة</p>
          </div>
        </div>
        {setup ? (
          <div className="flex flex-col gap-3 p-6 text-base leading-relaxed">
            <h2 className="text-xl font-bold">{setup === "short" ? "كلمة السر قصيرة" : "باقي كلمة السر"}</h2>
            <p>
              {setup === "short" ? "خلّها ١٢ حرفاً أو أكثر في " : "أضفها في Cloudflare باسم "}
              <strong dir="ltr" className="text-gold">ADMIN_PASS</strong>
              {setup === "short" ? "، ثم أعد النشر." : " (Settings، ثم Variables and Secrets)، ١٢ حرفاً أو أكثر، ثم أعد النشر."}
            </p>
          </div>
        ) : (
          <form
            className="flex flex-col gap-4 p-6"
            onSubmit={async (e) => {
              e.preventDefault()
              setBusy(true)
              setError(null)
              try {
                const r = await fetch("/api/login", { method: "POST", body: JSON.stringify({ name: name.trim(), password: text }) })
                const d = await r.json().catch(() => ({}))
                if (r.ok) return onIn()
                setError(
                  d.error === "wrong"
                    ? "اسم المستخدم أو كلمة السر غلط."
                    : d.error === "locked"
                      ? "محاولات كثيرة من هذا الاتصال. جرّب بكرة، أو من شبكة ثانية."
                      : "الخادم لا يردّ الآن. حاول بعد قليل.",
                )
              } catch {
                setError("تعذّر الاتصال. تأكد من الإنترنت.")
              }
              setBusy(false)
            }}
          >
            <label className="flex flex-col gap-1.5 text-base font-semibold">
              اسم المستخدم
              <input
                type="text"
                name="username"
                dir="ltr"
                autoComplete="username"
                autoCapitalize="words"
                autoCorrect="off"
                spellCheck={false}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${input} min-h-12`}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-base font-semibold">
              كلمة السر
              <input
                type="password"
                name="password"
                dir="ltr"
                autoComplete="current-password"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className={`${input} min-h-12`}
              />
            </label>
            {error ? <p role="alert" className="text-base text-red-800 dark:text-red-300">{error}</p> : null}
            <button type="submit" disabled={!name.trim() || !text || busy} className={`${btnGold} min-h-12`}>
              {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : null}
              ادخل
            </button>
            <p className="text-sm leading-relaxed text-muted-foreground">تبقى داخلاً ٣٠ يوماً في هذا المتصفح. في جهاز غيرك اضغط «خروج» بعد ما تخلص.</p>
          </form>
        )}
      </div>
      {themeSwitch}
    </main>
  )
}

const FILTERS = [
  ["all", "الكل"],
  ["drafts", "مسودّات"],
  ["stale", "تحتاج ترجمة"],
  ["hidden", "مخفيّة"],
  ["revised", "معدّلة"],
] as const

function Workbench({ themeSwitch, onOut }: { themeSwitch: ReactNode; onOut: () => void }) {
  const [view, setView] = useState<View>("stats")
  const [menu, setMenu] = useState(false)
  const [index, setIndex] = useState<Index | null>(null)
  const [lists, setLists] = useState<Partial<Record<Kind, Entry[]>>>({})
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  /** Published from here, and newer than this build. */
  const [live, setLive] = useState<Record<string, Draft> | null>(null)
  const [db, setDb] = useState(true)
  const [site, setSite] = useState<SiteState>(NO_STATE)
  const [inbox, setInbox] = useState<InboxData | null>(null)
  const [stale, setStale] = useState<Record<string, boolean>>({})
  const [open, setOpen] = useState<Open | null>(null)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [locals, setLocals] = useState<Record<string, Work>>({})
  const editorTop = useRef<HTMLDivElement>(null)

  /** Runs one thing at a time, and turns a failure into a sentence on screen. */
  const run = useCallback(async (job: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await job()
    } catch (e) {
      setError(says(e))
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    void import("@/data/fiqhIndex.json").then((m) => setIndex(m.default as unknown as Index))
  }, [])
  const loadAll = useCallback(async () => {
    const got = await loadSaved()
    setDb(got.db)
    setDrafts(got.drafts)
    setLive(got.live)
    return got.live
  }, [])
  useEffect(() => {
    void run(async () => {
      await loadAll()
      const [box, state] = await Promise.all([loadInbox(), api<SiteState>("/api/site").catch(() => Promise.reject(new Error(OFFLINE)))])
      setInbox(box)
      setSite(state)
    })
  }, [run, loadAll])

  const load = useCallback(
    async (kind: Kind, live: Record<string, Draft>) => {
      if (!index) return
      let items: Item[]
      if (kind === "issues" || kind === "articles") {
        const known = new Map((kind === "issues" ? index.issues : index.articles).map((i) => [i.ref, i as Item]))
        const refs = await builtRefs(kind)
        // Hidden issues are not in the index.
        for (const i of await Promise.all(refs.filter((r) => !known.has(r)).map((r) => readBuilt(kind, r)))) known.set(String(i.ref), i)
        items = refs.map((r) => known.get(r)!)
      } else items = await builtList(kind)
      const rows = items.map((i) => entryOf(kind, i))
      for (const d of Object.values(live)) {
        if (kindOf(d.key) !== kind || isBaked(d.key, d.saved)) continue
        const at = rows.findIndex((e) => e.key === d.key)
        if (at < 0) rows.push(entryOf(kind, d.data))
        else rows[at] = entryOf(kind, d.data)
      }
      setLists((l) => ({ ...l, [kind]: rows }))
    },
    [index],
  )

  const kind = view === "stats" || view === "inbox" || view === "users" ? null : view
  useEffect(() => {
    if (kind && index && live && !lists[kind]) void run(() => load(kind, live))
  }, [kind, index, live, lists, load, run])

  // Which drafts still wait for a translation: each is compared with what is published.
  const draftKeys = Object.values(drafts).map((d) => d.key + d.saved).join()
  useEffect(() => {
    let alive = true
    void (async () => {
      const out: Record<string, boolean> = {}
      for (const d of Object.values(drafts)) {
        const k = kindOf(d.key)
        try {
          const base = await readPublished(k, d.key, live?.[d.key])
          out[d.key] = staleOf(base, d.data).length > 0 || locsOf(d.data).some((x) => x.loc.ar?.trim() && LANGS.some((l) => !x.loc[l]?.trim()))
        } catch {
          /* shown as an ordinary draft */
        }
      }
      if (alive) setStale(out)
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKeys])

  const dirty = open ? !sameItem(open.now, open.saved) : false
  // Every keystroke is kept in this browser until it is saved or dropped, new items included.
  useEffect(() => {
    if (open) keepLocal(open.key, dirty && (open.base || isWritten(open.now)) ? { data: open.now, from: open.base, seen: open.seen } : null)
  }, [open, dirty])
  const openKeyNow = open?.key
  useEffect(() => setLocals(readLocals()), [openKeyNow, view, busy])
  useEffect(() => {
    // Keeps a focused field clear of the action bar at the foot of the screen.
    const root = document.documentElement
    root.style.scrollPaddingBottom = "110px"
    return () => {
      root.style.scrollPaddingBottom = ""
    }
  }, [])

  const show = (o: Open) => {
    setOpen(o)
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 })
      editorTop.current?.focus({ preventScroll: true })
    })
  }

  /** The next free number, counting files, drafts, and what is still only in this browser. */
  const nextRef = async (kind: Kind) => {
    const prefix = kind === "issues" ? "F" : "M"
    const mine = [...Object.keys(drafts), ...Object.keys(readLocals())].filter((k) => new RegExp(`^${prefix}\\d+$`).test(k))
    const used = [...(await builtRefs(kind as "issues" | "articles")), ...Object.keys(live ?? {}).filter((k) => k.startsWith(prefix)), ...mine]
    return `${prefix}${Math.max(0, ...used.map(numOf)) + 1}`
  }

  /** The newest save this browser has seen, so the server can tell if another device saved since. */
  const seen = (key: string) => [drafts[key]?.saved, live?.[key]?.saved].filter(Boolean).sort().pop() ?? null

  const openKey = (kind: Kind, key: string) =>
    run(async () => {
      const base = await readPublished(kind, key, live?.[key])
      const draft: Draft | undefined = drafts[key]
      const local = readLocals()[key]
      let work: Work | undefined = local ?? draft
      let crossed: string[] = []
      if (local && draft && local.seen !== draft.saved) {
        // Unsaved here, and meanwhile a newer draft came from another device.
        const both = merge(local.from, local.data, draft.data)
        work = { data: both.value as Item, from: draft.from }
        crossed = both.clashes
      }
      if (!work) {
        if (!base) throw new Error("لم تُوجد هذه المادة.")
        return show({ kind, key, base, seen: seen(key), saved: base, now: base })
      }
      if (!work.from && base) {
        // Written here as new, and meanwhile someone published another under its number.
        const ref = await nextRef(kind)
        const now = { ...work.data, ref, id: kind === "issues" ? "" : work.data.id }
        keepLocal(key, null)
        show({ kind, key: ref, was: draft && key, base: null, seen: null, saved: null, now })
        return setError(`الرقم ${displayRef(key, "ar")} أخذته مادة أخرى نُشرت، فصار رقم مادتك ${displayRef(ref, "ar")}. احفظها أو انشرها.`)
      }
      const met = merge(work.from, work.data, base)
      const { value } = met
      const clashes = [...new Set([...crossed, ...met.clashes])]
      const now = value as Item
      show({ kind, key, base, seen: seen(key), saved: draft && sameItem(draft.data, now) ? draft.data : draft ? null : base, now })
      if (clashes.length) setError(`نُشر تعديل آخر على هذه المادة وأنت تعدّلها. المعروض كلامك أنت في: ${clashes.join("، ")}. راجعه مع المنشور قبل النشر.`)
      else if (!sameItem(work.from, base)) setDone("نُشر تعديل آخر على هذه المادة، ودمجناه مع تعديلك.")
      else if (readLocals()[key]) setDone("رجّعنا لك تعديلات ما حفظتها من قبل.")
    })

  const create = (kind: Kind, title = "") =>
    run(async () => {
      const ref = await nextRef(kind)
      setView(kind)
      show({ kind, key: ref, base: null, seen: null, saved: null, now: blankItem(kind, ref, title) })
    })

  /** An issue's id is its book and the next free number, as the builder expects. */
  const withId = (o: Open): Item => {
    if (o.kind !== "issues" || o.base || !index) return o.now
    const book = String(o.now.bookId)
    if (String(o.now.id).startsWith(`${book}-`)) return o.now
    const taken = [...index.issues, ...Object.values({ ...live, ...drafts }).map((d) => d.data)].filter((i) => i.bookId === book && String(i.id).startsWith(`${book}-`))
    // Hidden issues are not in the index; the number of files is a floor that clears them.
    return { ...o.now, id: `${book}-${Math.max(lists.issues?.length ?? 0, ...taken.map((i) => numOf(String(i.id)))) + 1}` }
  }

  /** What was sent is now saved. Anything typed while it was on its way stays, and stays unsaved. */
  const settle = (sent: Open, data: Item, patch: Partial<Open>) =>
    setOpen((o) => o && (o.key === sent.key ? { ...o, ...patch, was: undefined, now: sameItem(o.now, sent.now) ? data : { ...o.now, id: data.id } } : o))

  const removeDraft = async (key: string) => {
    if (!drafts[key]) return
    await dropDraft(key)
    setDrafts(({ [key]: _, ...rest }) => rest)
  }

  const save = () =>
    open &&
    run(async () => {
      const data = withId(open)
      const d = await saveEdit({ key: open.key, live: false, from: open.base, data, seen: open.seen })
      setDrafts((all) => ({ ...all, [open.key]: d }))
      settle(open, data, { saved: data, seen: d.saved })
      setDone("حُفظت المسودّة. الموقع ما تغيّر.")
      if (open.was) await removeDraft(open.was)
    })

  const publish = (note: Loc | null) =>
    open &&
    run(async () => {
      let data = withId(open)
      if (note) data = { ...data, revisedAt: today(), revisionNote: note }
      // Measured from the built text, not from the last edit: that is what it will be merged into.
      const before = live?.[open.key]
      const from = before && !isBaked(open.key, before.saved) ? before.from : open.base
      const d = await saveEdit({ key: open.key, live: true, from, data, seen: open.seen })
      setLive((all) => ({ ...all, [open.key]: d }))
      setDrafts(({ [open.key]: _, ...rest }) => rest)
      settle(open, data, { base: data, saved: data, seen: d.saved })
      setLists((l) => {
        const row = entryOf(open.kind, data)
        const old = l[open.kind] ?? []
        return { ...l, [open.kind]: old.some((e) => e.key === row.key) ? old.map((e) => (e.key === row.key ? row : e)) : [...old, row] }
      })
      setDone(
        !open.base
          ? "حُفظت في السيرفر. صفحتها تُفتح للزوار مع النسخة القادمة من الموقع."
          : open.kind === "glossary" || open.kind === "quiz"
            ? "حُفظت في السيرفر. تظهر للزوار مع النسخة القادمة من الموقع."
            : "انحفظت، وصفحتها في الموقع تغيّرت الآن.",
      )
      if (open.was) await removeDraft(open.was)
    })

  const discard = () => {
    if (!open) return
    const draft = drafts[open.key]
    if (!window.confirm(draft ? "تحذف المسودّة والتعديلات؟ المنشور في الموقع لا يتأثر." : "تلغي التعديلات التي لم تحفظها؟")) return
    void run(async () => {
      await removeDraft(open.key)
      keepLocal(open.key, null)
      setOpen(open.base ? { ...open, saved: open.base, now: open.base } : null)
      setDone("رجعت كما كانت.")
    })
  }

  const go = (v: View) => {
    setView(v)
    setOpen(null)
    setQuery("")
    setFilter("all")
    setMenu(false)
    setError(null)
    setDone(null)
  }

  const chapters = useMemo<ChapterRow[]>(() => {
    const seen = new Map<string, ChapterRow>()
    for (const [rows, article] of [[index?.issues, false], [index?.articles, true]] as const)
      for (const i of rows ?? []) {
        const bookId = article ? "" : String(i.bookId)
        if (i.chapter && !seen.has(bookId + i.chapter.ar)) seen.set(bookId + i.chapter.ar, { bookId, name: i.chapter })
      }
    return [...seen.values()]
  }, [index])
  const titles = useMemo(
    () => Object.fromEntries([...(index?.issues ?? []), ...(index?.articles ?? [])].map((i) => [i.ref, titleOf(i)])),
    [index],
  )

  const rows = useMemo(() => {
    if (!kind || !lists[kind]) return null
    const published = lists[kind]!
    const mine: Record<string, Work> = { ...drafts, ...locals }
    const fresh = Object.keys(mine).filter((k) => kindOf(k) === kind && !published.some((e) => e.key === k))
    const words = fold(query).split(/\s+/).filter(Boolean)
    return [...fresh.map((k) => entryOf(kind, mine[k].data)), ...published].filter(
      (e) =>
        words.every((w) => e.search.includes(w)) &&
        (filter === "all" ||
          (filter === "drafts" && (drafts[e.key] || locals[e.key])) ||
          (filter === "hidden" && (site.hidden.includes(e.key) || (e.hidden && !site.shown.includes(e.key)))) ||
          (filter === "stale" && stale[e.key]) ||
          (filter === "revised" && e.revised)),
    )
  }, [kind, lists, drafts, locals, stale, query, filter, site])

  /** Takes effect on the live site at once: no draft, no publishing. */
  const change = (body: { ref: string; hidden?: boolean | null; badge?: Badge | null } | { numbers: NumberKey[] }, said: string) =>
    run(async () => {
      try {
        setSite(await api<SiteState>("/api/site", "PUT", body))
      } catch (e) {
        throw new Error(says(e) === "session" ? SIGNED_OUT : OFFLINE)
      }
      setDone(said)
    })
  /** Hidden by the switch, or in the file itself and not shown since. */
  const isOff = (ref: string, inFile?: boolean) => site.hidden.includes(ref) || Boolean(inFile && !site.shown.includes(ref))
  const toggle = (ref: string, title: string, inFile?: boolean) => {
    const off = isOff(ref, inFile)
    void change(
      { ref, hidden: inFile ? (off ? false : null) : off ? null : true },
      off ? (inFile ? `«${title}»: تظهر للزوار مع النسخة القادمة من الموقع.` : `«${title}» ظاهرة للزوار الآن.`) : `«${title}» مخفيّة عن الزوار الآن.`,
    )
  }

  const badge = (v: View) =>
    v === "stats" ? 0 : v === "inbox" ? (inbox ? inbox.notes.filter((n) => !n.closed).length + inbox.resets.length : 0) : v === "users" ? (inbox?.users.length ?? 0) : (lists[v]?.length ?? 0)
  const nav = (
    <nav aria-label="أقسام الإدارة" className="flex flex-col gap-1">
      {NAV.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          aria-current={view === key ? "page" : undefined}
          onClick={() => go(key)}
          className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-start text-base font-semibold transition-colors ${
            view === key ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-white/10"
          }`}
        >
          <Icon className="size-5" aria-hidden="true" />
          <span className="flex-1">{label}</span>
          {badge(key) ? <span className="text-sm tabular-nums">{badge(key)}</span> : null}
        </button>
      ))}
    </nav>
  )
  const links = (
    <div className="flex flex-col items-center gap-1">
      {themeSwitch}
      <a href="/ar" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-[15px] text-foreground hover:underline">
        <ExternalLink className="size-4" aria-hidden="true" />
        افتح الموقع
      </a>
      <button type="button" onClick={onOut} className="inline-flex min-h-11 items-center gap-2 text-[15px] text-foreground hover:underline">
        <LogOut className="size-4" aria-hidden="true" />
        خروج
      </button>
    </div>
  )

  return (
    <div className="min-h-dvh bg-background text-foreground lg:flex">
      <aside className="dark sticky top-0 z-30 bg-[#0a2f2b] text-foreground lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:gap-6 lg:overflow-y-auto lg:p-3.5">
        <div className="flex items-center gap-3 px-3.5 py-3 lg:px-2">
          <BrandMark className="size-9 lg:size-11" />
          <div className="flex-1">
            <p className="text-lg font-bold leading-tight text-white lg:text-2xl">تبيان</p>
            <p className="text-sm text-muted-foreground">لوحة الإدارة</p>
          </div>
          <button
            type="button"
            aria-expanded={menu}
            aria-label="القائمة"
            onClick={() => setMenu(!menu)}
            className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-white/5 lg:hidden"
          >
            {menu ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
        <div className={`${menu ? "flex" : "hidden"} flex-col gap-4 px-3.5 pb-4 lg:flex lg:flex-1 lg:justify-between lg:p-0`}>
          {nav}
          {links}
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-5 lg:px-8 lg:py-7">
        <div aria-live="polite">
          {error ? (
            <div className="mb-4 flex items-start gap-3 rounded-2xl border border-red-800/40 bg-red-500/10 p-4 text-base text-red-800 dark:border-red-300/40 dark:text-red-300">
              <AlertTriangle className="mt-1 size-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">{error}</span>
              <button type="button" onClick={() => setError(null)} aria-label="إغلاق" className="-m-2 flex size-11 shrink-0 items-center justify-center">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
          ) : done ? (
            <p className="mb-4 flex items-center gap-3 rounded-2xl bg-secondary p-4 text-base">
              <Check className="size-5 shrink-0 text-gold" aria-hidden="true" />
              {done}
            </p>
          ) : null}
        </div>

        {db ? null : <p className="mb-4 rounded-2xl bg-secondary p-4 text-base">{NO_DB}</p>}

        {!kind ? (
          <div className="mx-auto flex max-w-6xl flex-col gap-4">
            {view === "inbox" ? (
              <InboxView data={inbox} onData={setInbox} onWrite={(t) => void create("issues", t)} />
            ) : view === "users" ? (
              <UsersView data={inbox} />
            ) : (
              <StatsView numbers={site.numbers} onNumbers={(numbers) => void change({ numbers }, numbers.length ? "تغيّر ما يراه الزوار من الأرقام." : "الأرقام كلها مخفيّة عن الزوار.")} busy={busy} titles={titles} onWrite={(t) => void create("issues", t)} />
            )}
          </div>
        ) : (
          <div className="mx-auto flex max-w-[1180px] gap-7">
            <section className={`w-full xl:block xl:w-96 xl:shrink-0 ${open ? "hidden" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-[27px] font-bold">{KINDS[kind].label}</h1>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    aria-label="حدّث القائمة"
                    title="حدّث القائمة"
                    onClick={() =>
                      void run(async () => {
                        await load(kind, await loadAll())
                      })
                    }
                    className={`${btn} w-11 px-0`}
                  >
                    <RefreshCw className={`size-4.5 shrink-0 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
                  </button>
                  {KINDS[kind].canAdd ? (
                    <button type="button" disabled={busy || !index} onClick={() => void create(kind)} className={btn}>
                      <Plus className="size-4.5" aria-hidden="true" />
                      جديدة
                    </button>
                  ) : null}
                </div>
              </div>
              <label className="relative mt-3 block">
                <span className="sr-only">ابحث في القائمة</span>
                <Search className="pointer-events-none absolute inset-y-0 start-4 my-auto size-5 text-muted-foreground" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث برقم أو كلمة"
                  className={`${input} min-h-12 rounded-full ps-12`}
                />
              </label>
              <div role="group" aria-label="اعرض" className="mt-3 flex flex-wrap gap-1.5">
                {FILTERS.filter(([f]) => (f !== "revised" && f !== "hidden") || kind === "issues").map(([f, n]) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={`min-h-11 rounded-full px-3.5 text-[15px] font-semibold ${filter === f ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {rows ? (
                <ul className="mt-3 flex list-none flex-col gap-1 p-0 xl:max-h-[calc(100dvh-15rem)] xl:overflow-y-auto xl:[scrollbar-width:thin]">
                  {rows.map((e) => {
                    const mark = locals[e.key] ? "لم تُحفظ" : stale[e.key] ? "تحتاج ترجمة" : drafts[e.key] ? "مسودّة" : kind === "issues" && isOff(e.key, e.hidden) ? "مخفيّة" : e.recent ? "معدّلة" : ""
                    return (
                      <li key={e.key} className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          aria-current={open?.key === e.key || undefined}
                          onClick={() => void openKey(kind, e.key)}
                          className={`flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl border px-3.5 py-2.5 text-start transition-colors ${
                            open?.key === e.key ? "border-primary bg-card" : "border-transparent hover:bg-card"
                          }`}
                        >
                          {e.ref || mark ? (
                            <span className="flex justify-between gap-2 text-sm text-gold">
                              <span>{e.ref}</span>
                              <span>{mark}</span>
                            </span>
                          ) : null}
                          <span className="text-base font-semibold leading-normal">{e.title || "بلا عنوان"}</span>
                        </button>
                        {kind === "issues" && lists.issues?.some((x) => x.key === e.key) ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => toggle(e.key, e.title, e.hidden)}
                            aria-label={`${isOff(e.key, e.hidden) ? "أظهر" : "أخفِ"} ${e.ref}`}
                            title={isOff(e.key, e.hidden) ? "أظهرها للزوار" : "أخفِها عن الزوار"}
                            className={`flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-card ${isOff(e.key, e.hidden) ? "text-gold" : "text-muted-foreground"}`}
                          >
                            {isOff(e.key, e.hidden) ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                          </button>
                        ) : null}
                      </li>
                    )
                  })}
                  {rows.length ? null : <li className="p-4 text-base text-muted-foreground">لا شيء هنا.</li>}
                </ul>
              ) : (
                <p className="mt-6 flex items-center gap-2 text-base text-muted-foreground">
                  {error ? "لم تُحمّل القائمة. اضغط زرّ التحديث." : "لحظة…"}
                </p>
              )}
            </section>
            <div ref={editorTop} tabIndex={-1} className={`min-w-0 flex-1 outline-none ${open ? "" : "hidden xl:block"}`}>
              {open ? (
                <Editor
                  key={open.key}
                  open={open}
                  busy={busy}
                  dirty={dirty}
                  hasDraft={Boolean(drafts[open.key])}
                  chapters={chapters}
                  site={
                    open.kind === "issues" && open.base
                      ? {
                          off: isOff(open.key, Boolean(open.base.draft)),
                          onToggle: () => toggle(open.key, titleOf(open.base!), Boolean(open.base!.draft)),
                          badge: site.badges[open.key] ?? null,
                          onBadge: (b) => void change({ ref: open.key, badge: b }, "تغيّر الوسم في الموقع."),
                        }
                      : null
                  }
                  onChange={(now) => {
                    setDone(null)
                    setOpen((o) => o && { ...o, now })
                  }}
                  onBack={() => {
                    setOpen(null)
                    setDone(null)
                  }}
                  onSave={() => void save()}
                  onPublish={(n) => void publish(n)}
                  onDiscard={discard}
                />
              ) : (
                <p className="mt-24 text-center text-lg text-muted-foreground">اختر من القائمة لتعدّل.</p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

/** What the dates alone would show on the site today. */
const autoBadge = (i: Item) => {
  const [added, revised] = [i.addedAt as string | undefined, i.revisedAt as string | undefined]
  return isRecentlyAdded(added) ? "جديد" : isRecentlyRevised(revised, added) ? "معدّلة" : "بلا وسم"
}

function kindOf(key: string): Kind {
  if (/^F\d+$/.test(key)) return "issues"
  if (/^M\d+$/.test(key)) return "articles"
  return key.split("-")[0] as Kind
}

function Editor({
  open,
  busy,
  dirty,
  hasDraft,
  chapters,
  onChange,
  onBack,
  onSave,
  onPublish,
  onDiscard,
  site,
}: {
  site: { off: boolean; onToggle: () => void; badge: Badge | null; onBadge: (b: Badge | null) => void } | null
  open: Open
  busy: boolean
  dirty: boolean
  hasDraft: boolean
  chapters: ChapterRow[]
  onChange: (i: Item) => void
  onBack: () => void
  onSave: () => void
  onPublish: (note: Loc | null) => void
  onDiscard: () => void
}) {
  const { kind, now, base } = open
  const [lang, setLang] = useState<Lang>("ar")
  const [preview, setPreview] = useState(false)
  const [asking, setAsking] = useState(false)

  const problems = useMemo(() => {
    // What is already live with a fault must not lock the owner out of correcting something else in it.
    const old = new Set(base ? check(kind, base).map((p) => p.msg) : [])
    return check(kind, now)
      .filter((p) => base || p.msg !== "المعرّف ناقص" || kind !== "issues")
      .map((p) => (old.has(p.msg) ? { ...p, hard: false } : p))
  }, [kind, now, base])
  const hard = problems.filter((p) => p.hard)
  const stale = useMemo(() => staleOf(base, now), [base, now])
  const changed = !sameItem(base, now)
  const canPreview = kind === "issues" || kind === "articles"
  const state = busy ? "لحظة…" : dirty ? "تعديلات لم تُحفظ" : hasDraft ? "مسودّة محفوظة" : base ? "منشورة" : "جديدة"
  const where = [now.ref ? displayRef(String(now.ref), "ar") : "", (now.chapter as Loc | undefined)?.ar].filter(Boolean).join(" · ")

  const set = (path: (string | number)[], value: unknown) => {
    const next = setAt(now, path, value)
    // An emptied choice leaves no key behind, so the file reads as if it was never set.
    if (value === undefined) {
      const parent = getAt(next, path.slice(0, -1)) as Record<string | number, unknown>
      delete parent[path[path.length - 1]]
    }
    onChange(next)
  }

  return (
    <EditCtx.Provider value={{ item: now, lang, set }}>
      <div className="flex flex-col gap-4 pb-28 lg:pb-8">
        <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1 self-start text-base font-semibold text-gold hover:underline xl:hidden">
          <ChevronRight className="size-5" aria-hidden="true" />
          كل {KINDS[kind].label}
        </button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base">
            {where ? <strong className="text-gold">{where} · </strong> : null}
            <span className="text-muted-foreground">{state}</span>
          </h2>
          <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-border bg-background p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:border-0 lg:p-0 *:flex-1 lg:*:flex-none">
            {canPreview ? (
              <button type="button" onClick={() => setPreview(true)} className={btn}>
                <Eye className="size-4.5" aria-hidden="true" />
                معاينة
              </button>
            ) : null}
            <button type="button" disabled={busy || !dirty} onClick={onSave} className={btn}>
              <Bookmark className="size-4.5" aria-hidden="true" />
              مسودّة
            </button>
            <button type="button" disabled={busy || !changed} onClick={() => setAsking(true)} className={btnGold}>
              <Check className="size-4.5" aria-hidden="true" />
              انشر
            </button>
          </div>
        </div>

        {site ? (
          <section aria-label="في الموقع" className="grid gap-x-8 gap-y-2 rounded-2xl bg-card p-4 sm:grid-cols-2 sm:p-5">
            <div className="flex min-h-12 items-center justify-between gap-3 text-base font-semibold">
              <span id="seen">ظاهرة للزوار</span>
              <button type="button" role="switch" aria-checked={!site.off} aria-labelledby="seen" disabled={busy} onClick={site.onToggle} className="flex h-11 w-16 shrink-0 items-center">
                <span className={`flex h-8 w-16 items-center rounded-full p-1 ${site.off ? "justify-start bg-[#6b7f7b]" : "justify-end bg-[#2a7f70]"}`}>
                  <span className="size-6 rounded-full bg-white" />
                </span>
              </button>
            </div>
            <label className="flex min-h-12 items-center justify-between gap-3 text-base font-semibold">
              الوسم
              <select value={site.badge ?? ""} disabled={busy} onChange={(e) => site.onBadge((e.target.value || null) as Badge | null)} className="min-h-11 rounded-xl border border-input bg-background px-3 text-base font-normal">
                <option value="">تلقائي (الآن: {autoBadge(now)})</option>
                <option value="new">جديد</option>
                <option value="revised">معدّلة</option>
                <option value="none">بلا وسم</option>
              </select>
            </label>
          </section>
        ) : null}

        <div role="group" aria-label="لغة التحرير" className="flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] sm:gap-4">
          {LANGS.map((l) => {
            const bad = hard.filter((p) => p.lang === l).length + stale.filter((s) => s.lang === l).length
            return (
              <button
                key={l}
                type="button"
                aria-pressed={lang === l}
                onClick={() => setLang(l)}
                className={`inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-[3px] px-2 text-base font-semibold ${
                  lang === l ? "border-primary" : "border-transparent text-muted-foreground"
                }`}
              >
                {LANG_LABEL[l]}
                {bad ? (
                  <span className="min-w-5.5 rounded-full bg-red-700 px-1.5 text-center text-[13px] font-bold text-white dark:bg-red-300 dark:text-[#0b1f1d]">
                    {bad}
                    <span className="sr-only"> تحتاج إكمالاً</span>
                  </span>
                ) : (
                  <Check className="size-4 text-gold" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </div>
        {stale.some((s) => s.lang === lang) ? (
          <p className="rounded-2xl bg-secondary p-4 text-base">
            <strong>تحتاج تحديث:</strong> تغيّر العربي وبقيت {LANG_LABEL[lang]} على النصّ القديم في{" "}
            {stale.filter((s) => s.lang === lang).map((s) => s.where).join("، ")}.
          </p>
        ) : null}

        <ItemForm kind={kind} isNew={!base} chapters={chapters} />

        <section className="rounded-2xl bg-card p-4 sm:p-5">
          <h3 className="text-base font-bold">قبل النشر</h3>
          {stale.length ? (
            <p className="mt-2 flex items-start gap-2 text-[15px] text-red-800 dark:text-red-300">
              <AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden="true" />
              تغيّر العربي، وتحتاج تحديث: {[...new Set(stale.map((s) => LANG_LABEL[s.lang]))].join("، ")}.
            </p>
          ) : null}
          {problems.length ? (
            <ul className="mt-2 flex list-none flex-col gap-1.5 p-0 text-[15px]">
              {problems.map((p, i) => (
                <li key={i} className={`flex items-start gap-2 ${p.hard ? "text-red-800 dark:text-red-300" : "text-muted-foreground"}`}>
                  <AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden="true" />
                  <span>{p.msg}</span>
                </li>
              ))}
            </ul>
          ) : stale.length ? null : (
            <p className="mt-2 flex items-center gap-2 text-[15px]">
              <Check className="size-4.5 text-gold" aria-hidden="true" />
              كل شيء مكتمل باللغات الخمس.
            </p>
          )}
        </section>
        {hasDraft || dirty ? (
          <button type="button" disabled={busy} onClick={onDiscard} className="inline-flex min-h-11 items-center gap-2 self-start text-[15px] font-semibold text-red-800 hover:underline dark:text-red-300">
            <Trash2 className="size-4.5" aria-hidden="true" />
            {hasDraft ? "احذف المسودّة" : "ألغِ التعديلات"}
          </button>
        ) : null}
      </div>

      {preview ? <Preview kind={kind} item={now} lang={lang} onClose={() => setPreview(false)} /> : null}
      {asking ? (
        <PublishSheet
          open={open}
          hard={hard.length}
          stale={stale}
          onClose={() => setAsking(false)}
          onSave={
            dirty
              ? () => {
                  setAsking(false)
                  onSave()
                }
              : null
          }
          onPublish={(n) => {
            setAsking(false)
            onPublish(n)
          }}
        />
      ) : null}
    </EditCtx.Provider>
  )
}

/** The last question before it goes live: is anything missing, and should readers be told? */
function PublishSheet({
  open,
  hard,
  stale,
  onClose,
  onSave,
  onPublish,
}: {
  open: Open
  hard: number
  stale: { lang: Lang; where: string }[]
  onClose: () => void
  onSave: (() => void) | null
  onPublish: (note: Loc | null) => void
}) {
  const [fine, setFine] = useState(false)
  const [tell, setTell] = useState(false)
  const [note, setNote] = useState<Loc>(emptyLoc())
  const canTell = open.kind === "issues" && Boolean(open.base)
  const ready = !hard && (!stale.length || fine) && (!tell || LANGS.every((l) => note[l].trim()))
  const langs = LANGS.filter((l) => stale.some((s) => s.lang === l))
  return (
    <Modal open onClose={onClose} title={open.base ? "نشر التعديل" : `نشر ${KINDS[open.kind].one} جديدة`} closeLabel="إغلاق">
      <div className="flex flex-col gap-4 text-base">
        {hard ? (
          <p>{hard === 1 ? "باقي ملاحظة واحدة تمنع النشر" : `باقي ${hard} ملاحظات تمنع النشر`}، وهي مكتوبة بالأحمر آخر الصفحة.</p>
        ) : stale.length ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-4">
            <p>
              غيّرت العربي، وباقي على النصّ القديم: <strong>{langs.map((l) => LANG_LABEL[l]).join("، ")}</strong>.
            </p>
            <p className="text-muted-foreground">احفظها مسودّة ليترجمها الفريق، ثم انشر الخمس معاً.</p>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={fine} onChange={(e) => setFine(e.target.checked)} className="size-5 shrink-0 accent-[#f0b73f]" />
              التعديل إملائي، والترجمات صحيحة كما هي
            </label>
          </div>
        ) : (
          <p>تُحفظ اللغات الخمس معاً في السيرفر.</p>
        )}
        {canTell && !hard ? (
          <>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} className="size-5 shrink-0 accent-[#f0b73f]" />
              تغيّر الحكم أو المرجع: أظهر للزوار «معدّلة» مع السبب
            </label>
            {tell
              ? LANGS.map((l) => (
                  <label key={l} className="flex flex-col gap-1 text-[15px] font-semibold">
                    السبب ({LANG_LABEL[l]})
                    <textarea rows={2} dir={l === "ar" ? "rtl" : "ltr"} value={note[l]} onChange={(e) => setNote({ ...note, [l]: e.target.value })} className={`${input} font-normal`} />
                  </label>
                ))
              : null}
          </>
        ) : null}
        <div className="flex flex-wrap gap-2 *:flex-1">
          {onSave ? (
            <button type="button" onClick={onSave} className={btn}>
              احفظ مسودّة
            </button>
          ) : null}
          <button type="button" disabled={!ready} onClick={() => onPublish(tell ? note : null)} className={btnGold}>
            انشر الآن
          </button>
        </div>
      </div>
    </Modal>
  )
}
