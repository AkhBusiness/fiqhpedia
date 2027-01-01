"use client"

import type { SchoolFilter } from "@/components/school-selector-modal"
import { type Lang, schools, ui } from "@/lib/fiqh-data"

/**
 * All four, or one of them, a tap away on the entry itself. It writes the same
 * filter as the school picker in the header, which stays for the country and
 * the two-school view. Wraps rather than scrolls: the Russian names do not fit
 * one phone row, and a school out of sight is a school missing.
 */
export function SchoolTabs({
  lang,
  filter,
  onChange,
}: {
  lang: Lang
  filter: SchoolFilter
  onChange: (f: SchoolFilter) => void
}) {
  const tab = (on: boolean) =>
    `min-h-11 flex-1 shrink-0 whitespace-nowrap rounded-full px-2 text-sm font-semibold transition-colors sm:px-5 ${
      on ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-white/10"
    }`
  return (
    <div
      role="group"
      aria-label={ui.schoolLabel[lang]}
      className="flex max-w-full flex-wrap gap-0.5 rounded-3xl bg-secondary p-0.5"
    >
      <button type="button" aria-pressed={filter.mode === "all"} onClick={() => onChange({ mode: "all" })} className={tab(filter.mode === "all")}>
        {ui.schoolsFour[lang]}
      </button>
      {schools.map((s) => {
        const on =
          (filter.mode === "single" && filter.school === s.key) ||
          (filter.mode === "dual" && filter.schools.includes(s.key))
        return (
          <button key={s.key} type="button" aria-pressed={on} onClick={() => onChange({ mode: "single", school: s.key })} className={tab(on)}>
            {s.name[lang]}
          </button>
        )
      })}
    </div>
  )
}
