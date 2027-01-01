"use client"

import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Bookmark, ChevronDown, ChevronLeft, ChevronRight, Eye, EyeOff, Loader2, Mail, Plus, Settings2 } from "lucide-react"
import { useAccount } from "@/components/account-context"
import { errorText, text, type TextKey } from "@/components/account-text"
import { useSite } from "@/components/site-state"
import { useAppState } from "@/components/app-state"
import { useBookmarks } from "@/hooks/use-bookmarks"
import { api, ApiError, goodName, keyOf, MIN_PASSWORD, type Note, type NoteKind } from "@/lib/account"
import { displayRef, LANGS, type Lang, langLabels, rtlLangs, type SchoolKey, schools, ui } from "@/lib/fiqh-data"
import { articles, findByRef, issues, searchIndex } from "@/lib/fiqh-index"
import { entryPath } from "@/lib/site"

const field = "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground"
const gold = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-bold text-primary-foreground disabled:opacity-60"
const quiet = "inline-flex min-h-11 items-center text-[15px] font-semibold"
const card = "rounded-2xl bg-card p-4 sm:p-5"
const red = "text-red-800 dark:text-red-300"
const codeOf = (e: unknown) => (e instanceof ApiError ? e.message : "server")
const titleOf = (ref: string, lang: Lang) =>
  issues.find((i) => i.ref === ref)?.title[lang] ?? articles.find((a) => a.ref === ref)?.title[lang] ?? displayRef(ref, lang)

/** `?ask` opens the form, `?report=F54` opens it on that issue. */
type Where = { ask: NoteKind; ref: string | null } | null

export function AccountSection({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  const { user } = useAccount()
  const [where, setWhere] = useState<Where>(null)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const ref = q.get("report")
    if (ref && /^[FMA]\d+$/.test(ref)) setWhere({ ask: "report", ref })
    else if (q.has("ask")) setWhere({ ask: "question", ref: null })
  }, [])
  const close = () => {
    setWhere(null)
    window.history.replaceState(null, "", window.location.pathname)
    window.scrollTo(0, 0)
  }
  if (user === undefined)
    return (
      <p role="status" className="flex min-h-60 items-center justify-center">
        <Loader2 className="size-7 animate-spin text-gold" aria-hidden="true" />
        <span className="sr-only">{ui.accountSection[lang]}</span>
      </p>
    )
  if (!user) return <Entrance lang={lang} />
  if (where) return <Ask lang={lang} kind={where.ask} about={where.ref} onBack={close} />
  return (
    <Home
      lang={lang}
      onLang={onLang}
      onAsk={() => {
        setWhere({ ask: "question", ref: null })
        window.scrollTo(0, 0)
      }}
    />
  )
}

/** Signing in and joining. The owner signs in here too, by his name, and goes to the admin. */
function Entrance({ lang }: { lang: Lang }) {
  const t = text(lang)
  const { enter } = useAccount()
  const [join, setJoin] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [proof, setProof] = useState("")
  const [asked, setAsked] = useState(false)
  const [name, setName] = useState("")
  const [pass, setPass] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!goodName(name.trim())) return setError("name")
    if ((join || forgot) && [...pass].length < MIN_PASSWORD) return setError("short")
    setBusy(true)
    try {
      if (forgot) {
        const n = name.trim()
        await api("/api/account", "POST", { action: "reset", name: n, key: await keyOf(n, pass), text: proof })
        setAsked(true)
        setForgot(false)
        setPass("")
      } else if ((await enter(name, pass, join)) === "admin") return window.location.assign("/admin")
    } catch (err) {
      setError(codeOf(err))
    }
    setBusy(false)
  }
  const perks = [
    { Icon: Bookmark, key: "perk1" },
    { Icon: Mail, key: "perk2" },
    { Icon: Settings2, key: "perk3" },
  ] as const
  return (
    <div className="mx-auto grid max-w-4xl items-start gap-6 lg:grid-cols-2 lg:gap-12">
      <form onSubmit={submit} className={`${card} flex flex-col gap-4`}>
        <h1 className="text-[27px] font-bold leading-tight">{t(forgot ? "resetTitle" : join ? "titleJoin" : "title")}</h1>
        {asked ? <p role="status" className="rounded-xl bg-secondary p-3.5 text-base leading-relaxed">{t("resetSent")}</p> : null}
        {forgot ? <p className="text-base leading-relaxed text-muted-foreground">{t("resetNote")}</p> : null}
        <div role="group" hidden={forgot} aria-label={ui.accountSection[lang]} className="grid grid-cols-2 [&[hidden]]:hidden rounded-full bg-secondary p-0.5">
          {([false, true] as const).map((j) => (
            <button
              key={String(j)}
              type="button"
              aria-pressed={join === j}
              onClick={() => {
                setJoin(j)
                setError(null)
              }}
              className={`min-h-11 rounded-full px-3 text-[15px] font-semibold ${join === j ? "bg-primary text-primary-foreground" : ""}`}
            >
              {t(j ? "join" : "enter")}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-base font-semibold">
          {t("name")}
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            dir="auto"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${field} min-h-12`}
          />
          {join ? <span className="text-sm font-normal text-muted-foreground">{t("nameNote")}</span> : null}
        </label>
        <Password lang={lang} label={t(forgot ? "newPass" : "password")} note={join && !forgot ? t("passNote") : undefined} fresh={join || forgot} value={pass} onChange={setPass} />
        {forgot ? (
          <label className="flex flex-col gap-1.5 text-base font-semibold">
            {t("resetProof")}
            <textarea rows={3} dir="auto" maxLength={500} value={proof} onChange={(e) => setProof(e.target.value)} className={`${field} font-normal`} />
            <span className="text-sm font-normal text-muted-foreground">{t("resetProofNote")}</span>
          </label>
        ) : null}
        {error ? <p role="alert" className={`text-base ${red}`}>{errorText(lang, error)}</p> : null}
        <button type="submit" disabled={busy || !name.trim() || !pass || (forgot && !proof.trim())} className={gold}>
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : null}
          {t(forgot ? "resetSend" : join ? "goJoin" : "goEnter")}
        </button>
        {join && !forgot ? null : (
          <button
            type="button"
            onClick={() => {
              setForgot(!forgot)
              setAsked(false)
              setError(null)
              setPass("")
            }}
            className={`${quiet} self-start text-gold`}
          >
            {t(forgot ? "cancel" : "forgot")}
          </button>
        )}
        <p className="text-sm leading-relaxed text-muted-foreground">{t("privacy")}</p>
      </form>
      <div className="flex flex-col gap-4 lg:pt-5">
        <p className="text-base leading-relaxed text-muted-foreground">{t("intro")}</p>
        <ul className="flex flex-col gap-3">
          {perks.map(({ Icon, key }) => (
            <li key={key} className="flex items-center gap-3.5 text-base">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-card text-gold">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Password({ lang, label, note, fresh, value, onChange }: { lang: Lang; label: string; note?: string; fresh?: boolean; value: string; onChange: (v: string) => void }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5 text-base font-semibold">
        {label}
        <input
          type={shown ? "text" : "password"}
          name={fresh ? "new-password" : "password"}
          autoComplete={fresh ? "new-password" : "current-password"}
          dir="ltr"
          maxLength={200}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${field} min-h-12`}
        />
        {note ? <span className="text-sm font-normal leading-relaxed text-muted-foreground">{note}</span> : null}
      </label>
      <button type="button" aria-pressed={shown} onClick={() => setShown(!shown)} className={`${quiet} gap-2 self-start text-gold`}>
        {shown ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        {text(lang)("show")}
      </button>
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={card}>
      <h2 className="mb-2 text-xl font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Home({ lang, onLang, onAsk }: { lang: Lang; onLang: (l: Lang) => void; onAsk: () => void }) {
  const t = text(lang)
  const { user } = useAccount()
  const { ids } = useBookmarks()
  const saved = useMemo(() => ids.flatMap((id) => findByIdOrRef(id)).reverse(), [ids])
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex items-center gap-3.5">
        <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
          {[...user!.name][0].toUpperCase()}
        </span>
        <h1 className="min-w-0 break-words text-[27px] font-bold leading-tight"><bdi>{user!.name}</bdi></h1>
      </div>
      {user!.reset ? <ResetAlert lang={lang} /> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Notes lang={lang} onAsk={onAsk} />
        <Card title={t("saves")}>
          {saved.length ? (
            <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto">
              {saved.map((i) => (
                <li key={i.id}>
                  <Row href={entryPath(lang, i.ref)} title={i.title[lang]} note={displayRef(i.ref, lang)} lang={lang} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base leading-relaxed text-muted-foreground">{t("noSaves")}</p>
          )}
        </Card>
        <Settings lang={lang} onLang={onLang} />
      </div>
    </div>
  )
}
/** The owner of the account hears of a request made in his name, and can stop it. */
function ResetAlert({ lang }: { lang: Lang }) {
  const t = text(lang)
  const [gone, setGone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (gone) return null
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-2xl border border-red-800/40 bg-red-500/10 p-4 text-base dark:border-red-300/40">
      {t("resetAlert")}
      {error ? <span className={red}>{errorText(lang, error)}</span> : null}
      <button
        type="button"
        onClick={() =>
          api("/api/account", "PUT", { reset: false })
            .then(() => setGone(true))
            .catch((e) => setError(codeOf(e)))
        }
        className={`${quiet} ${red}`}
      >
        {t("resetCancel")}
      </button>
    </div>
  )
}
const findByIdOrRef = (id: string) => {
  const i = issues.find((x) => x.id === id)
  return i ? [i] : []
}

function Row({ href, title, note, lang }: { href: string; title: string; note: string; lang: Lang }) {
  const Arrow = rtlLangs.includes(lang) ? ChevronLeft : ChevronRight
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 py-2.5 hover:text-gold">
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold leading-snug">{title}</span>
        <span className="text-sm text-gold">{note}</span>
      </span>
      <Arrow className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )
}

function Notes({ lang, onAsk }: { lang: Lang; onAsk: () => void }) {
  const t = text(lang)
  const { markRead } = useAccount()
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sure, setSure] = useState<number | null>(null)
  useEffect(() => {
    api<{ notes: Note[] }>("/api/notes")
      .then((d) => setNotes(d.notes))
      .catch((e) => setError(codeOf(e)))
  }, [])
  const open = (n: Note) => {
    if (!n.replied || n.seen) return
    setNotes((l) => l!.map((x) => (x.id === n.id ? { ...x, seen: true } : x)))
    markRead()
    void api("/api/notes", "PUT", { id: n.id }).catch(() => {})
  }
  const remove = async (id: number) => {
    try {
      await api("/api/notes", "DELETE", { id })
      setNotes((l) => l!.filter((n) => n.id !== id))
    } catch (e) {
      setError(codeOf(e))
    }
  }
  return (
    <Card title={t("questions")}>
      {error ? <p role="alert" className={`text-base ${red}`}>{errorText(lang, error)}</p> : null}
      {notes && !notes.length ? <p className="text-base text-muted-foreground">{t("noQuestions")}</p> : null}
      <ul className="divide-y divide-border">
        {notes?.map((n) => (
          <li key={n.id}>
            <details className="group" onToggle={(e) => e.currentTarget.open && open(n)}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span dir="auto" className="line-clamp-2 break-words text-base font-semibold leading-snug group-open:line-clamp-none group-open:whitespace-pre-wrap">{n.text}</span>
                  <span className={`text-sm ${n.replied ? "text-gold" : "text-muted-foreground"}`}>
                    {t(n.kind)} · {t(n.replied ? "answered" : n.closed ? "closed" : "waiting")}
                    {n.replied && !n.seen ? <span aria-hidden="true" className="ms-2 inline-block size-2.5 rounded-full bg-red-400" /> : null}
                  </span>
                </span>
                <ChevronDown className="size-4.5 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="flex flex-col gap-2 pb-3">
                {n.ref ? <Row href={entryPath(lang, n.ref)} title={titleOf(n.ref, lang)} note={displayRef(n.ref, lang)} lang={lang} /> : null}
                {n.replied ? (
                  <div className="rounded-xl bg-secondary p-3.5">
                    <h3 className="text-sm font-bold text-gold">{t("reply")}</h3>
                    {n.reply ? <p dir="auto" className="whitespace-pre-wrap break-words text-base leading-relaxed">{n.reply}</p> : null}
                    {n.refs.filter((r) => findByRef(r)).map((r) => (
                      <Row key={r} href={entryPath(lang, r)} title={titleOf(r, lang)} note={displayRef(r, lang)} lang={lang} />
                    ))}
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("notFatwa")}</p>
                  </div>
                ) : null}
                <button type="button" onClick={() => (sure === n.id ? void remove(n.id) : setSure(n.id))} className={`${quiet} self-start ${red}`}>
                  {t(sure === n.id ? "delSure" : "del")}
                </button>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onAsk} className={`${gold} mt-3 w-full`}>
        <Plus className="size-5" aria-hidden="true" />
        {t("askTitle")}
      </button>
    </Card>
  )
}

function Settings({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  const t = text(lang)
  const { user, leave, forget } = useAccount()
  const { theme, setTheme, filter, setFilter } = useAppState()
  const [form, setForm] = useState<"pass" | "remove" | null>(null)
  const [old, setOld] = useState("")
  const [next, setNext] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const row = "flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 text-base font-semibold"
  const select = "min-h-11 max-w-[60%] rounded-xl border border-input bg-background px-3 text-base font-normal"
  const show = (f: typeof form) => {
    setForm(f)
    setOld("")
    setNext("")
    setError(null)
    setDone(false)
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (form === "pass" && [...next].length < MIN_PASSWORD) return setError("short")
    setBusy(true)
    try {
      const key = await keyOf(user!.name, old)
      if (form === "remove") {
        await api("/api/account", "DELETE", { key })
        return forget()
      }
      await api("/api/account", "PATCH", { key, next: await keyOf(user!.name, next) })
      show(null)
      setDone(true)
    } catch (err) {
      setError(codeOf(err))
    }
    setBusy(false)
  }
  return (
    <Card title={t("settings")}>
      <div className="divide-y divide-border">
        <label className={row}>
          {ui.schoolLabel[lang]}
          <select
            value={filter.mode === "single" ? filter.school : filter.mode}
            onChange={(e) => setFilter(e.target.value === "all" ? { mode: "all" } : { mode: "single", school: e.target.value as SchoolKey })}
            className={select}
          >
            <option value="all">{ui.allSchools[lang]}</option>
            {schools.map((s) => <option key={s.key} value={s.key}>{s.name[lang]}</option>)}
            {filter.mode === "dual" ? <option value="dual" disabled>{t("two")}</option> : null}
          </select>
        </label>
        <label className={row}>
          {ui.language[lang]}
          <select value={lang} onChange={(e) => onLang(e.target.value as Lang)} className={select}>
            {LANGS.map((l) => <option key={l} value={l}>{langLabels.find((x) => x.key === l)?.label}</option>)}
          </select>
        </label>
        <div className={row}>
          <span>{ui.theme[lang]}</span>
          <div role="group" aria-label={ui.theme[lang]} className="flex rounded-full bg-secondary p-0.5">
            {(["light", "dark"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={theme === v} onClick={() => setTheme(v)} className={`min-h-11 rounded-full px-4 text-[15px] ${theme === v ? "bg-primary text-primary-foreground" : ""}`}>
                {ui[v === "light" ? "themeLight" : "themeDark"][lang]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-5 py-1.5">
          <button type="button" aria-expanded={form === "pass"} onClick={() => show(form === "pass" ? null : "pass")} className={quiet}>{t("changePass")}</button>
          <button type="button" onClick={() => leave().catch((e) => setError(codeOf(e)))} className={quiet}>{t("signOut")}</button>
          <button type="button" aria-expanded={form === "remove"} onClick={() => show(form === "remove" ? null : "remove")} className={`${quiet} ${red}`}>{t("remove")}</button>
        </div>
      </div>
      {form ? (
        <form onSubmit={submit} className="mt-2 flex flex-col gap-3">
          <input name="username" autoComplete="username" value={user!.name} readOnly hidden />
          {form === "remove" ? <p className="text-base leading-relaxed">{t("removeNote")}</p> : null}
          <Password lang={lang} label={t("oldPass")} value={old} onChange={setOld} />
          {form === "pass" ? <Password lang={lang} label={t("newPass")} note={t("passNote")} fresh value={next} onChange={setNext} /> : null}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !old || (form === "pass" && !next)} className={form === "remove" ? `${gold} bg-red-800 text-white` : gold}>
              {t(form === "remove" ? "removeGo" : "save")}
            </button>
            <button type="button" onClick={() => show(null)} className={`${quiet} px-4`}>{t("cancel")}</button>
          </div>
        </form>
      ) : null}
      {error ? <p role="alert" className={`mt-2 text-base ${red}`}>{errorText(lang, error)}</p> : null}
      {done ? <p role="status" className="mt-2 text-base text-gold">{t("changed")}</p> : null}
    </Card>
  )
}

function Ask({ lang, kind: first, about, onBack }: { lang: Lang; kind: NoteKind; about: string | null; onBack: () => void }) {
  const t = text(lang)
  const { off } = useSite()
  const [kind, setKind] = useState<NoteKind>(first)
  const [body, setBody] = useState("")
  const [late, setLate] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setLate(body), 350)
    return () => clearTimeout(id)
  }, [body])
  // What the site already answers comes before sending: most questions have an entry.
  const near = useMemo(() => {
    if (kind !== "question" || late.trim().length < 4) return []
    const strict = searchIndex(late)
    const found = strict.issues.length ? strict : searchIndex(late, undefined, true)
    return found.issues.filter((i) => !off.has(i.ref)).slice(0, 3)
  }, [late, kind, off])
  const Back = rtlLangs.includes(lang) ? ChevronRight : ChevronLeft
  const label: TextKey = kind === "question" ? "yourQuestion" : kind === "message" ? "yourMessage" : "yourReport"
  const ref = kind === "report" ? about : null
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <button type="button" onClick={onBack} className={`${quiet} gap-1.5 self-start text-gold`}>
        <Back className="size-4.5" aria-hidden="true" />
        {ui.accountSection[lang]}
      </button>
      <h1 className="text-[27px] font-bold leading-tight">{t("askTitle")}</h1>
      {sent ? (
        <div role="status" className={`${card} flex flex-col items-start gap-4 text-base`}>
          {t("sent")}
          <button type="button" onClick={onBack} className={gold}>{ui.accountSection[lang]}</button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError(null)
            try {
              await api("/api/notes", "POST", { kind, text: body, lang, ref })
              setSent(true)
            } catch (err) {
              setError(codeOf(err))
            }
            setBusy(false)
          }}
        >
          <div role="group" aria-label={t("askTitle")} className="grid grid-cols-3 rounded-full bg-secondary p-0.5">
            {(["question", "message", "report"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-11 rounded-full px-1.5 text-[15px] font-semibold leading-tight ${kind === k ? "bg-primary text-primary-foreground" : ""}`}>
                {t(k)}
              </button>
            ))}
          </div>
          {ref ? <p className="text-base font-semibold"><span className="text-gold">{displayRef(ref, lang)}</span> · {titleOf(ref, lang)}</p> : null}
          <label className="flex flex-col gap-1.5 text-base font-semibold">
            {t(label)}
            <textarea rows={6} dir="auto" maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className={`${field} font-normal leading-relaxed`} />
          </label>
          {near.length ? (
            <Card title={t("maybe")}>
              <ul className="divide-y divide-border">
                {near.map((i) => <li key={i.ref}><Row href={entryPath(lang, i.ref)} title={i.title[lang]} note={displayRef(i.ref, lang)} lang={lang} /></li>)}
              </ul>
            </Card>
          ) : null}
          {error ? <p role="alert" className={`text-base ${red}`}>{errorText(lang, error)}</p> : null}
          <button type="submit" disabled={busy || body.trim().length < 3} className={gold}>
            {busy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : null}
            {t("send")}
          </button>
          {kind === "question" ? <p className="text-sm leading-relaxed text-muted-foreground">{t("notFatwa")}</p> : null}
        </form>
      )}
    </div>
  )
}
