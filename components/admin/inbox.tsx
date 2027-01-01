"use client"

import { useMemo, useState } from "react"
import { Check, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react"
import { btn, btnGold, card, input } from "@/components/admin/fields"
import { LANG_LABEL } from "@/components/admin/model"
import { SIGNED_OUT } from "@/components/admin/store"
import { api, ApiError, type Note } from "@/lib/account"
import { displayRef } from "@/lib/fiqh-data"
import { issues, searchIndex } from "@/lib/fiqh-index"
import { entryPath } from "@/lib/site"

export type AdminNote = Note & { name: string }
export interface InboxData {
  notes: AdminNote[]
  resets: { id: number; name: string; text: string; sent: string; created: string; notes: number }[]
  users: { name: string; created: string; notes: number }[]
}
export const loadInbox = () => api<InboxData>("/api/inbox").catch((e) => Promise.reject(new Error(say(e))))
const say = (e: unknown) => {
  const c = e instanceof ApiError ? e.message : ""
  return c === "session" ? SIGNED_OUT : c === "offline" ? "تعذّر الاتصال. تأكد من الإنترنت." : "لم يتمّ الطلب. حاول بعد قليل."
}
const KIND = { question: "سؤال", message: "رسالة", report: "بلاغ خطأ" } as const
const day = (iso: string) => new Date(iso).toLocaleDateString("ar-u-nu-latn", { day: "numeric", month: "long", timeZone: "Asia/Riyadh" })
const h1 = "text-[27px] font-bold sm:text-3xl"

export function InboxView({ data, onData, onWrite }: { data: InboxData | null; onData: (d: InboxData) => void; onWrite: (title: string) => void }) {
  const [tab, setTab] = useState<"open" | "all">("open")
  if (!data) return <h1 className={h1}>الأسئلة والرسائل</h1>
  const list = data.notes.filter((n) => tab === "all" || !n.closed)
  const put = (n: Partial<AdminNote> & { id: number }) => onData({ ...data, notes: data.notes.map((x) => (x.id === n.id ? { ...x, ...n } : x)) })
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={h1}>الأسئلة والرسائل</h1>
        <div role="group" aria-label="العرض" className="flex rounded-full bg-secondary p-0.5">
          {([["open", "الجديدة"], ["all", "الكل"]] as const).map(([k, n]) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-11 rounded-full px-4 text-[15px] font-semibold ${tab === k ? "bg-primary text-primary-foreground" : ""}`}>
              {n}
            </button>
          ))}
        </div>
      </div>
      {data.resets.map((r) => (
        <ResetCard key={r.id} r={r} onGone={(allowed) => onData({ ...data, resets: data.resets.filter((x) => (allowed ? x.name !== r.name : x.id !== r.id)) })} />
      ))}
      {list.length ? (
        list.map((n) => <NoteCard key={n.id} note={n} onChange={put} onGone={() => onData({ ...data, notes: data.notes.filter((x) => x.id !== n.id) })} onWrite={onWrite} />)
      ) : (
        <p className={`${card} text-base`}>{tab === "open" ? "لا أسئلة جديدة." : "ما وصل شيء بعد."}</p>
      )}
    </>
  )
}

/** A forgotten password. Whoever knows the name can ask, so the owner sees what he can check the claim against. */
function ResetCard({ r, onGone }: { r: InboxData["resets"][number]; onGone: (allowed: boolean) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const answer = async (allow: boolean) => {
    setBusy(true)
    setError(null)
    try {
      await api("/api/inbox", "PUT", { id: r.id, allow })
      onGone(allow)
    } catch (e) {
      setError(say(e))
      setBusy(false)
    }
  }
  return (
    <section className={`${card} flex flex-col gap-3 border border-primary`} aria-label={`طلب كلمة سر من ${r.name}`}>
      <p className="text-sm text-muted-foreground">
        <strong className="text-gold">طلب كلمة سر جديدة</strong> · {day(r.sent)}
      </p>
      <p className="text-lg font-semibold"><bdi>{r.name}</bdi></p>
      <p dir="auto" className="whitespace-pre-wrap break-words text-base leading-relaxed">{r.text || "لم يكتب إثباتاً."}</p>
      <p className="rounded-xl bg-secondary p-3.5 text-base leading-relaxed">
        الصحيح عندنا: سجّل {day(r.created)}، وأرسل {r.notes ? `${r.notes} من الأسئلة والرسائل` : "لا شيء"}. إن لم يطابق كلامه فارفض، فقد يكون غير صاحب الحساب.
      </p>
      {error ? <p role="alert" className="text-base text-red-800 dark:text-red-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void answer(true)} className={btnGold}>وافق</button>
        <button type="button" disabled={busy} onClick={() => void answer(false)} className={btn}>ارفض</button>
      </div>
    </section>
  )
}

function NoteCard({ note: n, onChange, onGone, onWrite }: { note: AdminNote; onChange: (n: Note) => void; onGone: () => void; onWrite: (title: string) => void }) {
  const [reply, setReply] = useState(n.reply ?? "")
  const [refs, setRefs] = useState<string[]>(n.refs)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sure, setSure] = useState(false)
  // The entries nearest to the question, in the language it was asked in.
  const near = useMemo(() => {
    if (n.kind !== "question") return []
    const strict = searchIndex(n.text).issues
    return (strict.length ? strict : searchIndex(n.text, undefined, true).issues).slice(0, 4)
  }, [n.kind, n.text])
  const act = async (f: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await f()
    } catch (e) {
      setError(say(e))
    }
    setBusy(false)
  }
  const put = (body: object) => act(async () => onChange((await api<{ note: Note }>("/api/inbox", "PUT", { id: n.id, ...body })).note))
  const shown = [...new Set([...near.map((i) => i.ref), ...refs])]
  const same = reply.trim() === (n.reply ?? "") && refs.join() === n.refs.join()
  return (
    <section className={`${card} flex flex-col gap-3`} aria-label={`${KIND[n.kind]} من ${n.name}`}>
      <p className="text-sm text-muted-foreground">
        <strong className="text-gold">{KIND[n.kind]}</strong> · <bdi>{n.name}</bdi> · {LANG_LABEL[n.lang]} · {day(n.sent)}
        {n.replied ? " · رددت عليه" : n.closed ? " · مغلق" : ""}
      </p>
      <p dir="auto" className="whitespace-pre-wrap break-words text-lg font-semibold leading-relaxed">{n.text}</p>
      {n.ref ? <a href={entryPath("ar", n.ref)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center self-start text-base font-semibold text-gold">{displayRef(n.ref, "ar")} · {issues.find((i) => i.ref === n.ref)?.title.ar}</a> : null}
      {shown.length ? (
        <fieldset className="flex flex-col">
          <legend className="text-base font-bold">أقرب المسائل عندنا، علّم ما ترسله مع الرد</legend>
          {shown.map((r) => (
            <label key={r} className="flex min-h-11 items-center gap-3 text-base">
              <input type="checkbox" checked={refs.includes(r)} onChange={(e) => setRefs(e.target.checked ? [...refs, r] : refs.filter((x) => x !== r))} className="size-5 shrink-0 accent-primary" />
              <span>{displayRef(r, "ar")} · {issues.find((i) => i.ref === r)?.title.ar ?? ""}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <label className="flex flex-col gap-1.5 text-base font-semibold">
        ردّك
        <textarea rows={3} dir="auto" maxLength={5000} value={reply} onChange={(e) => setReply(e.target.value)} className={`${input} font-normal leading-relaxed`} />
      </label>
      {error ? <p role="alert" className="text-base text-red-800 dark:text-red-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || same || (!reply.trim() && !refs.length)} onClick={() => put({ reply, refs })} className={btnGold}>
          {busy ? <Loader2 className="size-4.5 animate-spin" aria-hidden="true" /> : null}
          {n.replied ? "حدّث الردّ" : "أرسل الردّ"}
        </button>
        {n.kind === "question" ? <button type="button" onClick={() => onWrite(n.lang === "ar" ? n.text.slice(0, 120) : "")} className={btn}><Plus className="size-4.5" aria-hidden="true" />اكتب له مسألة</button> : null}
        <button type="button" disabled={busy} onClick={() => put({ closed: !n.closed })} className={btn}>
          {n.closed ? <RotateCcw className="size-4.5" aria-hidden="true" /> : <Check className="size-4.5" aria-hidden="true" />}
          {n.closed ? "افتحه" : "أغلقه بلا ردّ"}
        </button>
        <button type="button" disabled={busy} onClick={() => (sure ? void act(async () => { await api("/api/inbox", "DELETE", { id: n.id }); onGone() }) : setSure(true))} className={btn}>
          <Trash2 className="size-4.5" aria-hidden="true" />
          {sure ? "تأكيد الحذف" : "احذف"}
        </button>
      </div>
    </section>
  )
}

export function UsersView({ data }: { data: InboxData | null }) {
  return (
    <>
      <h1 className={h1}>المسجّلون</h1>
      {data?.users.length ? (
        <ul className={`${card} divide-y divide-border`}>
          {data.users.map((u) => (
            <li key={u.name} className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 py-2 text-base">
              <bdi className="break-all font-semibold">{u.name}</bdi>
              <span className="text-sm text-muted-foreground">سجّل {day(u.created)}{u.notes ? ` · أرسل ${u.notes}` : ""}</span>
            </li>
          ))}
        </ul>
      ) : data ? (
        <p className={`${card} text-base`}>ما سجّل أحد بعد.</p>
      ) : null}
    </>
  )
}
