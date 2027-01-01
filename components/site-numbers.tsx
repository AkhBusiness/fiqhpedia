"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { type CountryRow, countryName, WorldMap } from "@/components/world-map"
import { displayRef, type Lang } from "@/lib/fiqh-data"
import { articles, issues } from "@/lib/fiqh-index"
import { entryPath } from "@/lib/site"

const T = {
  title: { ar: "تبيان بالأرقام", en: "Tibyan in numbers", ru: "Тибьян в цифрах", es: "Tibyan en cifras", uk: "Тібʼян у цифрах" },
  visitors: { ar: "زيارة", en: "visits", ru: "посещений", es: "visitas", uk: "відвідувань" },
  views: { ar: "قراءة للمسائل والمقالات", en: "entries read", ru: "прочтений", es: "lecturas", uk: "прочитань" },
  map: { ar: "من أين يزورنا الناس", en: "Where readers come from", ru: "Откуда наши читатели", es: "De dónde nos leen", uk: "Звідки наші читачі" },
  reads: { ar: "الأكثر قراءة", en: "Most read", ru: "Самое читаемое", es: "Lo más leído", uk: "Найчитаніше" },
} as const

interface Numbers {
  visitors?: number
  views?: number
  countries?: CountryRow[]
  reads?: CountryRow[]
}

/** The part of the statistics the owner chose to show. Loaded only when he chose any. */
export function SiteNumbers({ lang }: { lang: Lang }) {
  const [d, setD] = useState<Numbers | null>(null)
  useEffect(() => {
    fetch("/api/numbers")
      .then((r) => (r.ok ? r.json() : null))
      .then(setD)
      .catch(() => {
        /* the page stands without them */
      })
  }, [])
  const title = (ref: string) => issues.find((i) => i.ref === ref)?.title[lang] ?? articles.find((a) => a.ref === ref)?.title[lang]
  const reads = d?.reads?.filter((r) => title(r.k) || r.k[0] === "A") ?? []
  if (!d || !(d.visitors || d.views || d.countries?.length || reads.length)) return null
  return (
    <section aria-labelledby="site-numbers">
      <h2 id="site-numbers" className="text-[23px] font-bold leading-snug text-foreground">{T.title[lang]}</h2>
      <div className="mt-4 flex flex-col gap-3">
        {d.visitors || d.views ? (
          <dl className="grid grid-cols-2 gap-3">
            {(["visitors", "views"] as const).map((k) =>
              d[k] ? (
                <div key={k} className="flex flex-col rounded-2xl bg-card p-4">
                  <dt className="order-2 text-[15px] text-muted-foreground">{T[k][lang]}</dt>
                  <dd className="text-3xl font-bold tabular-nums text-gold">{d[k].toLocaleString("en")}</dd>
                </div>
              ) : null,
            )}
          </dl>
        ) : null}
        {d.countries?.length ? (
          <div className="rounded-2xl bg-card p-4">
            <h3 className="mb-2 text-lg font-bold">{T.map[lang]}</h3>
            <WorldMap rows={d.countries} lang={lang} label={`${T.map[lang]}: ${d.countries.slice(0, 5).map((c) => countryName(c.k, lang)).join("، ")}`} />
          </div>
        ) : null}
        {reads.length ? (
          <div className="rounded-2xl bg-card p-4">
            <h3 className="text-lg font-bold">{T.reads[lang]}</h3>
            <ol className="list-none divide-y divide-border p-0">
              {reads.map((r) => (
                <li key={r.k}>
                  <Link href={entryPath(lang, r.k)} className="flex min-h-12 items-center gap-2 py-1.5 text-base font-semibold hover:text-gold">
                    <span className="shrink-0 text-sm text-gold">{displayRef(r.k, lang)}</span>
                    {title(r.k)}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </section>
  )
}
