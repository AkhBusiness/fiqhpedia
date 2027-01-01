"use client"

import { useEffect, useState } from "react"
import type { Lang } from "@/lib/fiqh-data"

interface World {
  sphere: string
  grat: string
  lands: Record<string, { d?: string; c?: [number, number] }>
}
export interface CountryRow {
  k: string
  n: number
}

/** A country's name in the reader's language, from the browser itself. */
export function countryName(code: string, lang: Lang): string {
  if (code === "PS") return { ar: "فلسطين", en: "Palestine", ru: "Палестина", es: "Palestina", uk: "Палестина" }[lang]
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code
  } catch {
    return code
  }
}

/**
 * The whole earth, by day in the light theme and by night in the dark one.
 * A country is filled the deeper (by night, the brighter) the more visitors
 * it sent, and carries a dot, so that the small ones are seen on a phone too.
 */
export function WorldMap({ rows, lang, label }: { rows: CountryRow[]; lang: Lang; label: string }) {
  const [world, setWorld] = useState<World | null>(null)
  const [on, setOn] = useState<string | null>(null)
  useEffect(() => {
    void import("@/data/world.json").then((m) => setWorld(m.default as unknown as World))
  }, [])
  const count = new Map(rows.map((r) => [r.k, r.n]))
  const top = Math.max(1, ...rows.map((r) => r.n))
  const share = (k: string) => Math.sqrt((count.get(k) ?? 0) / top)
  const text = (k: string) => `${countryName(k, lang)}: ${(count.get(k) ?? 0).toLocaleString("en")}`
  const touch = (k: string) => ({ onPointerEnter: () => setOn(k), onClick: () => setOn(k) })
  return (
    <figure className="m-0">
      <svg viewBox="0 0 1000 520" role="img" aria-label={label} className="block aspect-[1000/520] w-full">
        {world ? (
          <>
            <path d={world.sphere} className="fill-[#d3e8ec] dark:fill-[#061c20]" />
            <path d={world.grat} className="fill-none stroke-[#b4d3d9] dark:stroke-[#12343a]" strokeWidth={0.6} />
            <g className="stroke-[#d3e8ec] dark:stroke-[#061c20]" strokeWidth={0.5}>
              {Object.entries(world.lands).map(([k, l]) =>
                l.d ? (
                  <g key={k} {...(k === "-" ? {} : touch(k))}>
                    <path d={l.d} className="fill-[#f2ead6] dark:fill-[#1d4843]" />
                    {count.has(k) ? <path d={l.d} className="fill-[#0f6a5c] dark:fill-[#f0b73f]" opacity={0.25 + 0.6 * share(k)} /> : null}
                  </g>
                ) : null,
              )}
            </g>
            {rows.map(({ k }) => {
              const c = world.lands[k]?.c
              return c ? (
                <g key={k} {...touch(k)}>
                  <circle cx={c[0]} cy={c[1]} r={9 + 13 * share(k)} className="fill-[#0f6a5c] dark:fill-[#ffd883]" opacity={0.22} />
                  <circle cx={c[0]} cy={c[1]} r={3.5 + 4 * share(k)} className="fill-[#0b4a41] stroke-white dark:fill-[#ffe9b8] dark:stroke-none" strokeWidth={1} />
                </g>
              ) : null
            })}
          </>
        ) : null}
      </svg>
      <figcaption aria-live="polite" className="mt-1 min-h-7 text-center text-base font-semibold">
        {on ? text(on) : ""}
      </figcaption>
    </figure>
  )
}
