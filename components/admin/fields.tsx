"use client"

import { createContext, type ReactNode, useContext, useState } from "react"
import { Plus, X } from "lucide-react"
import { schools } from "@/lib/fiqh-data"
import { type Item, type Lang, type Loc, type SchoolKey, SCHOOLS, fieldLabel, getAt, setAt, words } from "@/components/admin/model"

export const input =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
export const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-input px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-accent disabled:opacity-40"
export const btnGold =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-[15px] font-bold text-primary-foreground disabled:opacity-40"
export const card = "rounded-2xl bg-card p-4 sm:p-5"

interface Editing {
  item: Item
  lang: Lang
  set: (path: (string | number)[], value: unknown) => void
}
export const EditCtx = createContext<Editing | null>(null)
export const useEdit = () => useContext(EditCtx)!

export function Labelled({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-semibold text-foreground">{label}</span>
        {note ? <span className="text-sm text-muted-foreground">{note}</span> : null}
      </span>
      {children}
    </label>
  )
}

/** One text, in the language being edited. Away from Arabic, the Arabic stays above it to translate from. */
export function LocField({ path, label, rows = 2, big }: { path: (string | number)[]; label?: string; rows?: number; big?: boolean }) {
  const { item, lang, set } = useEdit()
  const loc = (getAt(item, path) ?? {}) as Loc
  const text = loc[lang] ?? ""
  return (
    <Labelled label={label ?? fieldLabel(path)} note={text.trim() ? `${words(text)} كلمة` : undefined}>
      {lang !== "ar" && loc.ar ? (
        <span dir="rtl" className="whitespace-pre-line rounded-xl bg-secondary px-3.5 py-2.5 text-[15px] leading-relaxed text-foreground">
          {loc.ar}
        </span>
      ) : null}
      <textarea
        dir={lang === "ar" ? "rtl" : "ltr"}
        lang={lang}
        rows={rows}
        value={text}
        onChange={(e) => set([...path, lang], e.target.value)}
        className={`${input} max-h-[70vh] leading-[1.8] [field-sizing:content] ${big ? "text-lg font-bold" : ""}`}
      />
    </Labelled>
  )
}

/** References: chosen from the locked list, never typed. */
export function Sources({ path, catalogue, label = "المراجع", add = "أضف من كتب المذهب" }: { path: (string | number)[]; catalogue: Loc[]; label?: string; add?: string }) {
  const { item, set } = useEdit()
  const list = (getAt(item, path) ?? []) as Loc[]
  const left = catalogue.filter((b) => !list.some((s) => s.ar === b.ar))
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[15px] font-semibold">{label}</span>
      <div className="flex flex-wrap gap-2">
        {list.map((s, i) => (
          <span key={s.ar} className="inline-flex min-h-11 items-center rounded-full bg-background ps-4 text-[15px]">
            {s.ar}
            <button
              type="button"
              aria-label={`احذف ${s.ar}`}
              onClick={() => set(path, list.filter((_, n) => n !== i))}
              className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </span>
        ))}
        {left.length ? (
          <span className="relative inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-muted-foreground px-4 text-[15px] focus-within:ring-2 focus-within:ring-primary">
            <Plus className="size-4" aria-hidden="true" />
            {add}
            <select
              aria-label={add}
              value=""
              onChange={(e) => {
                const b = catalogue.find((x) => x.ar === e.target.value)
                if (b) set(path, [...list, b])
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              <option value="">…</option>
              {left.map((b) => (
                <option key={b.ar} className="bg-popover text-foreground">
                  {b.ar}
                </option>
              ))}
            </select>
          </span>
        ) : null}
      </div>
    </div>
  )
}

/** The four schools, one open at a time, each marked when something in it is wrong. */
export function SchoolPanel({ children }: { children: (s: SchoolKey) => ReactNode }) {
  const [open, setOpen] = useState<SchoolKey>("hanafi")
  return (
    <section className={`${card} flex flex-col gap-4`}>
      <div role="group" aria-label="المذهب" className="grid grid-cols-4 gap-1.5">
        {SCHOOLS.map((s) => {
          const c = schools.find((x) => x.key === s.key)!.color
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={open === s.key}
              onClick={() => setOpen(s.key)}
              className={`min-h-11 rounded-xl border-2 px-1 text-[15px] font-bold ${c.border} ${open === s.key ? c.solid : "text-foreground"}`}
            >
              {s.label}
            </button>
          )
        })}
      </div>
      {children(open)}
    </section>
  )
}

export function Select({ label, value, onChange, options, empty }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[]; empty?: string }) {
  return (
    <Labelled label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${input} min-h-12`}>
        {empty ? <option value="" className="bg-popover">{empty}</option> : null}
        {options.map(([v, n]) => (
          <option key={v} value={v} className="bg-popover">
            {n}
          </option>
        ))}
      </select>
    </Labelled>
  )
}

export { setAt }
