"use client"

import { useEffect, useState } from "react"
import { Plus } from "lucide-react"
import { displayRef, schools } from "@/lib/fiqh-data"
import type { NumberKey } from "@/components/site-state"
import { type CountryRow, countryName, WorldMap } from "@/components/world-map"
import { card } from "@/components/admin/fields"
import { SIGNED_OUT } from "@/components/admin/store"
import { LANG_LABEL, type Lang } from "@/components/admin/model"

interface Row {
  k: string | number
  n: number
}
interface Stats {
  setup?: boolean
  days: number
  dates: string[]
  series: Row[]
  visitors: number
  views: number
  reads: Row[]
  misses: Row[]
  schools: Row[]
  langs: Row[]
  countries: CountryRow[]
  unit: "hour" | "day" | "month" | "year"
  total: number
  since: string | null
}

const num = (n: number) => n.toLocaleString("en")
const times = (n: number) => (n === 1 ? "مرّة" : n === 2 ? "مرّتان" : n <= 10 ? `${n} مرّات` : `${num(n)} مرّة`)
const noon = (d: string) => new Date(`${d}T12:00:00Z`)
const weekday = (d: string) => noon(d).toLocaleDateString("ar", { weekday: "long", timeZone: "UTC" })
const monthDay = (d: string) => noon(d).toLocaleDateString("ar-u-nu-latn", { day: "numeric", month: "numeric", timeZone: "UTC" })

const monthName = (k: string) => noon(`${k}-01`).toLocaleDateString("ar-u-nu-latn", { month: "long", year: "numeric", timeZone: "UTC" })
const PERIODS = [[1, "اليوم"], [7, "٧ أيام"], [30, "٣٠ يوماً"], [365, "السنة"], [0, "منذ البداية"]] as const
const SHOWN: [NumberKey, string][] = [
  ["visitors", "عدد الزيارات"],
  ["views", "عدد القراءات"],
  ["map", "خريطة الزوار"],
  ["reads", "الأكثر قراءة"],
]

interface StatsProps {
  titles: Record<string, string>
  onWrite: (title: string) => void
  /** What readers see of this, on the home page. */
  numbers: NumberKey[]
  onNumbers: (n: NumberKey[]) => void
  busy: boolean
}

export function StatsView({ titles, onWrite, numbers, onNumbers, busy }: StatsProps) {
  const [days, setDays] = useState(7)
  const [data, setData] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [allPlaces, setAllPlaces] = useState(false)

  useEffect(() => {
    let alive = true
    setError(null)
    fetch(`/api/stats?days=${days}`, { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) throw new Error(SIGNED_OUT)
        if (!r.ok || !r.headers.get("Content-Type")?.includes("json")) throw new Error("العدّاد لا يردّ الآن. حاول بعد قليل.")
        return r.json()
      })
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof TypeError ? "تعذّر الاتصال. تأكد من الإنترنت." : e.message))
    return () => {
      alive = false
    }
  }, [days])

  const head = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-[27px] font-bold sm:text-3xl">الإحصائيات</h1>
        <div role="group" aria-label="المدّة" className="flex flex-wrap rounded-3xl bg-secondary p-0.5">
          {PERIODS.map(([d, n]) => (
            <button
              key={d}
              type="button"
              aria-pressed={days === d}
              onClick={() => setDays(d)}
              className={`min-h-11 rounded-full px-3 text-[15px] font-semibold sm:px-4 ${days === d ? "bg-primary text-primary-foreground" : ""}`}
            >
              {n}
            </button>
          ))}
        </div>
    </div>
  )

  if (error)
    return (
      <>
        {head}
        <p role="alert" className={`${card} text-base`}>{error}</p>
      </>
    )
  if (!data)
    return (
      <>
        {head}
        <p className="text-base text-muted-foreground">لحظة، نجمع الأرقام…</p>
      </>
    )
  if (data.setup)
    return (
      <>
        {head}
        <p className={`${card} text-base leading-relaxed`}>
          العدّاد يحتاج قاعدة بيانات، اربط قاعدة <strong dir="ltr">tibyan</strong> بالمشروع في Cloudflare باسم <strong dir="ltr">DB</strong>، وأعد النشر.
        </p>
      </>
    )

  const at = new Map(data.series.map((r) => [String(r.k), r.n]))
  const cols =
    data.unit === "month" || data.unit === "year"
      ? data.dates.map((d, i) => ({ key: d, label: data.unit === "year" ? d : (data.dates.length - 1 - i) % 3 === 0 ? String(Number(d.slice(5))) + "/" + d.slice(2, 4) : "", full: data.unit === "year" ? d : monthName(d) }))
      : data.days === 1
      ? Array.from({ length: 24 }, (_, h) => ({ key: String(h), label: h % 6 === 0 ? `${h}:00` : "", full: `الساعة ${h}:00` }))
      : data.dates.map((d, i) => ({
          key: d,
          label: data.days === 7 ? weekday(d) : i % 7 === 1 ? monthDay(d) : "",
          full: data.days === 7 ? weekday(d) : monthDay(d),
        }))
  const top = Math.max(1, ...cols.map((c) => at.get(c.key) ?? 0))
  const places = data.countries.filter((c) => c.k)
  const unknown = data.countries.find((c) => !c.k)?.n ?? 0
  const school = (k: string) => schools.find((s) => s.key === k)

  return (
    <>
      {head}
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["الزوار", data.visitors, data.days === 1 ? "بلا أسماء ولا تتبّع" : "من زار في يومين يُعدّ مرّتين"],
          ["المشاهدات", data.views, "فتح مسألة أو مقالة أو برهان"],
          ["بحث بلا نتيجة", data.misses.reduce((s, r) => s + r.n, 0), "كلمات تحتاج مسألة"],
          ["المشاهدات منذ البداية", data.total, data.since ? `من ${monthDay(data.since)}` : "لم يبدأ العدّ بعد"],
        ].map(([t, v, d]) => (
          <div key={t} className={`${card} flex flex-col gap-1`}>
            <dt className="text-base text-muted-foreground">{t}</dt>
            <dd className="text-3xl font-bold tabular-nums sm:text-4xl">{num(v as number)}</dd>
            <dd className="text-sm text-muted-foreground">{d}</dd>
          </div>
        ))}
      </dl>

      <section className={card}>
        <h2 className="text-xl font-bold">{data.days === 1 ? "الزوار اليوم، حسب ساعة دخولهم" : data.unit === "year" ? "الزوار كل سنة" : data.unit === "month" ? "الزوار كل شهر" : `الزوار في آخر ${data.days === 7 ? "٧ أيام" : "٣٠ يوماً"}`}</h2>
        <ul className="mt-5 flex h-52 list-none items-end gap-[3px] p-0 sm:gap-1.5">
          {cols.map((c) => {
            const n = at.get(c.key) ?? 0
            return (
              <li key={c.key} title={`${c.full}: ${num(n)}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="sr-only">{c.full}:</span>
                <span className={`text-sm font-semibold tabular-nums ${data.days === 7 || cols.length <= 12 ? "" : "sr-only"}`}>{num(n)}</span>
                <span
                  className="w-full max-w-16 shrink-0 rounded-t-lg bg-[#2f8a7b] dark:bg-[#41a08f]"
                  style={{ height: n ? `max(4px, ${(n / top) * 70}%)` : "1px" }}
                />
                <span aria-hidden="true" className="flex h-5 w-0 justify-center whitespace-nowrap text-[13px] text-muted-foreground">
                  {c.label}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-xl font-bold">من أين يدخلون</h2>
        <div className="mt-3 grid items-center gap-5 xl:grid-cols-[2fr_1fr]">
          <WorldMap rows={places} lang="ar" label="خريطة العالم وعليها بلدان الزوار، وأسماؤها وأعدادها في القائمة" />
          <div>
            <Bars rows={(allPlaces ? places : places.slice(0, 6)).map((r) => ({ t: countryName(r.k, "ar"), n: r.n }))} />
            {places.length > 6 ? (
              <button type="button" onClick={() => setAllPlaces(!allPlaces)} className="mt-3 min-h-11 text-base font-semibold text-gold hover:underline">
                {allPlaces ? "اعرض أول ستة" : `كل البلدان (${places.length})`}
              </button>
            ) : null}
            {unknown ? <p className="mt-3 text-sm text-muted-foreground">{num(unknown)} بلا بلد معروف. تسجيل البلدان بدأ مع v41.</p> : null}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-3 xl:grid-cols-2">
        <section className={card}>
          <h2 className="text-xl font-bold">الأكثر قراءة</h2>
          <Bars
            rows={(all ? data.reads : data.reads.slice(0, 7)).map((r) => ({
              t: `${displayRef(String(r.k), "ar")} · ${titles[String(r.k)] ?? ""}`,
              n: r.n,
              href: `/ar/${String(r.k)[0] === "F" ? "fiqh" : String(r.k)[0] === "M" ? "articles" : "aqidah"}/${r.k}`,
            }))}
          />
          {data.reads.length > 7 ? (
            <button type="button" onClick={() => setAll(!all)} className="mt-3 min-h-11 text-base font-semibold text-gold hover:underline">
              {all ? "اعرض أول سبعة" : `اعرض الكل (${data.reads.length})`}
            </button>
          ) : null}
        </section>
        <section className={card}>
          <h2 className="text-xl font-bold">بحثوا عنه وما لقوه</h2>
          <p className="text-[15px] text-muted-foreground">كل بحث هنا مسألة تستحق أن تُكتب.{data.days === 365 || data.days === 0 ? " كلمات البحث تُحفظ ٩٠ يوماً." : ""}</p>
          {data.misses.length ? (
            <ul className="mt-2 list-none p-0">
              {data.misses.map((r) => (
                <li key={r.k} className="flex min-h-13 items-center gap-3 border-b border-border text-base last:border-0">
                  <span dir="auto" className="min-w-0 flex-1 break-words">{r.k}</span>
                  <span className="shrink-0 text-[15px] text-muted-foreground">{times(r.n)}</span>
                  <button
                    type="button"
                    onClick={() => onWrite(String(r.k))}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 text-[15px] font-semibold text-gold hover:underline"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    اكتبها
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          )}
        </section>
        <section className={card}>
          <h2 className="text-xl font-bold">مذاهب الزوار</h2>
          <Bars rows={data.schools.map((r) => ({ t: school(String(r.k))?.name.ar ?? "كل المذاهب", n: r.n, color: school(String(r.k))?.color.solid }))} />
        </section>
        <section className={card}>
          <h2 className="text-xl font-bold">لغات الزوار</h2>
          <Bars rows={data.langs.map((r) => ({ t: LANG_LABEL[r.k as Lang], n: r.n }))} />
        </section>
        <section className={`${card} xl:col-span-2`}>
          <h2 className="text-xl font-bold">ما يراه الزوار من الأرقام</h2>
          <p className="text-[15px] text-muted-foreground">يظهر في الصفحة الرئيسية، منذ بداية العدّ، ويتحدّث كل عشر دقائق.</p>
          <div className="mt-2 grid gap-x-8 sm:grid-cols-2">
            {SHOWN.map(([k, n]) => (
              <label key={k} className="flex min-h-12 items-center gap-3 text-base">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={numbers.includes(k)}
                  onChange={(e) => onNumbers(e.target.checked ? [...numbers, k] : numbers.filter((x) => x !== k))}
                  className="size-5 shrink-0 accent-[#f0b73f]"
                />
                {n}
              </label>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}

const Empty = () => <p className="mt-3 text-base text-muted-foreground">لا شيء في هذه المدّة.</p>

function Bars({ rows }: { rows: { t: string; n: number; href?: string; color?: string }[] }) {
  if (!rows.length) return <Empty />
  const top = Math.max(...rows.map((r) => r.n))
  return (
    <ul className="mt-3 flex list-none flex-col gap-3 p-0">
      {rows.map((r) => (
        <li key={r.t} className="flex flex-col gap-1.5">
          <span className="flex items-baseline justify-between gap-3 text-base">
            {r.href ? (
              <a href={r.href} target="_blank" rel="noreferrer" className="min-w-0 hover:underline">
                {r.t}
              </a>
            ) : (
              <span className="min-w-0">{r.t}</span>
            )}
            <span className="shrink-0 font-semibold tabular-nums">{num(r.n)}</span>
          </span>
          <span className="h-2 rounded-full bg-background">
            <span className={`block h-full rounded-full ${r.color ?? "bg-primary"}`} style={{ width: `${(r.n / top) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}
