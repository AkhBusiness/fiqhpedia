"use client"

import { ChevronDown, Plus, Trash2 } from "lucide-react"
import { displayRef } from "@/lib/fiqh-data"
import { card, btn, input, Labelled, LocField, SchoolPanel, Select, Sources, useEdit } from "@/components/admin/fields"
import {
  BOOKS,
  GRADES,
  type Item,
  type Kind,
  LANGS,
  type Loc,
  NATURES,
  SCHOOLS,
  SCHOOL_BOOKS,
  type SchoolKey,
  WORKS,
  emptyLoc,
} from "@/components/admin/model"

const NEW_CHAPTER = "+"

function Details({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className={`${card} group`}>
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 text-base font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden="true" />
        {title}
      </summary>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </details>
  )
}

function Plain({ name, label, number, fixed }: { name: string; label: string; number?: boolean; fixed?: boolean }) {
  const { item, set } = useEdit()
  return (
    <Labelled label={label}>
      <input
        dir="ltr"
        type={number ? "number" : "text"}
        min={number ? 1 : undefined}
        readOnly={fixed}
        value={String(item[name] ?? "")}
        onChange={(e) => set([name], number ? Number(e.target.value) : e.target.value)}
        className={`${input} min-h-12 ${fixed ? "text-muted-foreground" : ""}`}
      />
    </Labelled>
  )
}

/** A chapter is chosen with its five names together, so one chapter never ends up with two spellings. */
function ChapterField({ chapters, optional }: { chapters: Loc[]; optional?: boolean }) {
  const { item, set } = useEdit()
  const now = item.chapter as Loc | undefined
  const known = chapters.some((c) => c.ar === now?.ar)
  return (
    <>
      <Select
        label="الباب"
        value={known ? now!.ar : now ? NEW_CHAPTER : ""}
        empty={optional ? "بلا باب" : now ? undefined : "اختر الباب"}
        options={[...chapters.map((c) => [c.ar, c.ar] as const), [NEW_CHAPTER, "باب جديد…"]]}
        onChange={(v) => set(["chapter"], v === NEW_CHAPTER ? emptyLoc() : chapters.find((c) => c.ar === v))}
      />
      {now && !known ? <LocField path={["chapter"]} label="اسم الباب الجديد" rows={1} /> : null}
    </>
  )
}

function IssueForm({ isNew, chapters }: FormProps) {
  const { item, set } = useEdit()
  const rulings = item.rulings as Record<SchoolKey, { grade?: string; nature?: string }>
  return (
    <>
      <LocField path={["title"]} rows={1} big />
      <LocField path={["summary"]} />
      <SchoolPanel>
        {(s) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="الدرجة"
                empty="بلا درجة"
                value={rulings[s].grade ?? ""}
                options={GRADES}
                onChange={(v) => set(["rulings", s, "grade"], v || undefined)}
              />
              <Select
                label="وصفه في العبادة"
                empty="بلا وصف"
                value={rulings[s].nature ?? ""}
                options={NATURES}
                onChange={(v) => set(["rulings", s, "nature"], v || undefined)}
              />
            </div>
            <LocField key={s} path={["rulings", s, "text"]} label="نصّ الحكم" rows={4} />
            <Sources path={["rulings", s, "sources"]} catalogue={SCHOOL_BOOKS[s]} />
          </>
        )}
      </SchoolPanel>
      <Details title="الرقم والكتاب والباب والترتيب" open={isNew}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Plain name="ref" label="الرقم" fixed />
          <Plain name="id" label="المعرّف" fixed />
          <Select label="الكتاب" value={String(item.bookId)} options={BOOKS.map((b) => [b.id, b.label])} onChange={(v) => set(["bookId"], v)} />
          <ChapterField chapters={chapters.filter((c) => c.bookId === item.bookId).map((c) => c.name)} />
          <Plain name="seq" label="الترتيب داخل الباب" number />
        </div>
        <label className={`min-h-11 items-center gap-3 text-base ${isNew ? "flex" : "hidden"}`}>
          <input
            type="checkbox"
            checked={Boolean(item.draft)}
            onChange={(e) => set(["draft"], e.target.checked || undefined)}
            className="size-5 accent-[#f0b73f]"
          />
          انشرها مخفيّة عن الزوار
        </label>
      </Details>
    </>
  )
}

function ArticleForm({ isNew, chapters }: FormProps) {
  const { item, set } = useEdit()
  const sections = item.sections as { id: string }[]
  return (
    <>
      <LocField path={["title"]} rows={1} big />
      <LocField path={["excerpt"]} />
      {sections.map((s, i) => (
        <section key={i} className={`${card} flex flex-col gap-4`}>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-gold">القسم {i + 1}</h3>
            {sections.length > 1 ? (
              <button
                type="button"
                aria-label={`احذف القسم ${i + 1}`}
                onClick={() => {
                  if (window.confirm(`تحذف القسم ${i + 1} باللغات الخمس؟`)) set(["sections"], sections.filter((_, n) => n !== i))
                }}
                className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              >
                <Trash2 className="size-5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <LocField path={["sections", i, "heading"]} label={i === 0 ? "العنوان الفرعي (يُترك فارغاً في الأول)" : "العنوان الفرعي"} rows={1} />
          <LocField path={["sections", i, "body"]} label="المتن (سطر فارغ يفصل الفقرات)" rows={6} />
          <Labelled label="معرّف القسم" note="بالإنجليزية، يظهر في الرابط">
            <input dir="ltr" value={s.id} onChange={(e) => set(["sections", i, "id"], e.target.value)} className={input} />
          </Labelled>
        </section>
      ))}
      <button
        type="button"
        onClick={() => set(["sections"], [...sections, { id: `section-${sections.length + 1}`, heading: emptyLoc(), body: emptyLoc() }])}
        className={`${btn} self-start`}
      >
        <Plus className="size-4" aria-hidden="true" />
        قسم جديد
      </button>
      <div className={card}>
        <Sources path={["sources"]} catalogue={WORKS} label="المصادر" add="أضف مصدراً" />
      </div>
      <Details title="الرقم والباب والبراهين المرتبطة" open={isNew}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Plain name="ref" label="الرقم" fixed />
          <Plain name="id" label="المعرّف" fixed={!isNew} />
          <ChapterField optional chapters={chapters.filter((c) => c.bookId === "").map((c) => c.name)} />
          <Plain name="seq" label="الترتيب داخل الباب" number />
          <Labelled label="البراهين المرتبطة" note="مثال: A1, A2">
            <input
              dir="ltr"
              defaultValue={((item.relatedRefs as string[]) ?? []).join(", ")}
              onChange={(e) => set(["relatedRefs"], e.target.value.split(/[,،\s]+/).filter(Boolean))}
              className={`${input} min-h-12`}
            />
          </Labelled>
        </div>
      </Details>
    </>
  )
}

function ProofForm() {
  const { item } = useEdit()
  const verse = (item.quran as { verse?: string } | undefined)?.verse
  return (
    <>
      <LocField path={["title"]} rows={1} big />
      <LocField path={["tagline"]} rows={1} />
      <section className={`${card} flex flex-col gap-4`}>
        {(item.premises as Loc[]).map((_, i) => (
          <LocField key={i} path={["premises", i]} rows={3} />
        ))}
        <LocField path={["conclusion"]} rows={3} />
      </section>
      {verse ? (
        <section className={`${card} flex flex-col gap-4`}>
          {/* Read only on purpose: a verse is copied from the muṣḥaf, not edited on a phone. */}
          <p className="text-lg leading-loose">{verse}</p>
          <LocField path={["quran", "ref"]} rows={1} />
        </section>
      ) : null}
    </>
  )
}

function TermForm() {
  const { item } = useEdit()
  return (
    <>
      <LocField path={["term"]} rows={1} big />
      <LocField path={["briefDefinition"]} rows={3} />
      {item.linguistic ? <LocField path={["linguistic"]} /> : null}
      {item.legal ? <LocField path={["legal"]} /> : null}
      {item.technical ? (
        <SchoolPanel>
          {(s) => (
            <>
              <LocField key={s} path={["technical", s, "text"]} label="اصطلاحاً" rows={4} />
              <Sources path={["technical", s, "sources"]} catalogue={SCHOOL_BOOKS[s]} />
            </>
          )}
        </SchoolPanel>
      ) : (
        <div className={card}>
          <Sources path={["sources"]} catalogue={WORKS} label="المصادر" add="أضف مصدراً" />
        </div>
      )}
    </>
  )
}

function QuizForm() {
  const { item, lang, set } = useEdit()
  return (
    <>
      <p className="text-[15px] text-muted-foreground">
        {SCHOOLS.find((s) => s.key === item.school)?.label} · {displayRef(String(item.ref), "ar")}
      </p>
      <LocField path={["question"]} rows={2} big />
      <fieldset className={`${card} flex flex-col gap-4`}>
        <legend className="sr-only">الخيارات</legend>
        {(item.options as Loc[]).map((_, i) => (
          <div key={i} className="flex items-start gap-3">
            <label className="mt-7 flex size-11 shrink-0 items-center justify-center">
              <input
                type="radio"
                name="answer"
                aria-label={`الخيار ${i + 1} هو الصواب`}
                checked={item.answer === i}
                onChange={() => set(["answer"], i)}
                className="size-5 accent-[#f0b73f]"
              />
            </label>
            <div className="min-w-0 flex-1">
              <LocField path={["options", i]} label={`الخيار ${i + 1}${item.answer === i ? " (الصواب)" : ""}`} rows={1} />
            </div>
          </div>
        ))}
      </fieldset>
      <LocField key={lang} path={["explain"]} rows={3} />
    </>
  )
}

export interface ChapterRow {
  /** Empty for article chapters. */
  bookId: string
  name: Loc
}
interface FormProps {
  isNew: boolean
  chapters: ChapterRow[]
}

export function ItemForm({ kind, ...p }: FormProps & { kind: Kind }) {
  if (kind === "issues") return <IssueForm {...p} />
  if (kind === "articles") return <ArticleForm {...p} />
  if (kind === "theology") return <ProofForm />
  if (kind === "glossary") return <TermForm />
  return <QuizForm />
}

export function blankItem(kind: Kind, ref: string, title = ""): Item {
  const t = { ...emptyLoc(), ar: title }
  return kind === "issues"
    ? {
        ref,
        id: "",
        bookId: "taharah",
        seq: 1,
        title: t,
        summary: emptyLoc(),
        rulings: Object.fromEntries(SCHOOLS.map((s) => [s.key, { text: emptyLoc(), sources: [] }])),
      }
    : {
        id: "",
        ref,
        seq: 1,
        title: t,
        excerpt: emptyLoc(),
        relatedRefs: [],
        sections: [{ id: "intro", heading: emptyLoc(), body: emptyLoc() }],
        sources: [],
      }
}

export const missingIn = (item: Item, locs: Loc[]) => Object.fromEntries(LANGS.map((l) => [l, locs.filter((x) => !x[l]?.trim()).length]))
