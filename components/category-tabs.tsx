"use client"

import { type Category, categories, type Lang, ui } from "@/lib/fiqh-data"
import { chaptersOf } from "@/lib/fiqh-index"

interface CategoryTabsProps {
  lang: Lang
  activeId: string
  counts: Record<string, number>
  onSelect: (id: string) => void
  /** Chapter currently filtered to, or "" for the whole book. */
  activeChapter: string
  onSelectChapter: (key: string) => void
}

export function CategoryTabs({
  lang,
  activeId,
  counts,
  onSelect,
  activeChapter,
  onSelectChapter,
}: CategoryTabsProps) {
  // Chapters belong to the open book, so they are only worth showing once a
  // book is chosen — during a search or in Saved there is no single book.
  const chapters = activeId ? chaptersOf(activeId) : []
  return (
    <nav
      aria-label={lang === "ar" ? "أبواب الفقه" : lang === "ru" ? "Разделы фикха" : "Fiqh sections"}
      // الجوال: شريطان أفقيان ينزلان مع الصفحة؛ تثبيتهما تحت الترويسة يأكل ربع الشاشة.
      // الشاشة الكبيرة: عمود جانبي ثابت، وله تمريره إن طال.
      className="px-3 pb-1 pt-3 sm:px-6 lg:sticky lg:top-[119px] lg:max-h-[calc(100dvh-119px)] lg:w-60 lg:self-start lg:overflow-y-auto lg:[scrollbar-width:thin] lg:shrink-0 lg:px-0 lg:py-5"
    >
      <div className="mx-auto max-w-6xl lg:max-w-none">
        <div className="inline-flex max-w-full rounded-full bg-secondary p-1 lg:block lg:w-full lg:rounded-2xl lg:bg-transparent lg:p-0">
          <ul className="flex gap-0.5 overflow-x-auto [scrollbar-width:none] lg:flex-col lg:gap-0.5 lg:overflow-visible [&::-webkit-scrollbar]:hidden">
            {categories.map((cat: Category) => {
              const active = cat.id === activeId
              const count = counts[cat.id] ?? 0
              return (
                <li key={cat.id} className="shrink-0 lg:w-full">
                  {/* A book with nothing in it is still listed — the reader
                      should see the plan — but it does not open. A tab that
                      leads to an empty page reads as a broken site, not as
                      work in progress; "soon" says which it is. */}
                  <button
                    type="button"
                    onClick={count > 0 ? () => onSelect(cat.id) : undefined}
                    disabled={count === 0}
                    aria-disabled={count === 0 || undefined}
                    title={count === 0 ? ui.comingSoon[lang] : undefined}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm whitespace-nowrap transition-all duration-300 lg:w-full lg:justify-between lg:rounded-xl lg:px-3 ${
                      active
                        ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                        : count === 0
                          ? "cursor-default font-medium text-muted-foreground"
                          : "font-semibold text-foreground hover:text-gold"
                    }`}
                  >
                    <span>{cat.name[lang]}</span>
                    {count > 0 ? (
                      <span
                        className={`text-[13px] font-semibold tabular-nums ${
                          active ? "text-primary-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {count}
                      </span>
                    ) : (
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[13px] font-bold text-muted-foreground">
                        {ui.comingSoon[lang]}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>

        {activeId && chapters.length > 0 ? (
          <div className="mt-2 lg:mt-3">
            <ul className="flex gap-0.5 overflow-x-auto [scrollbar-width:none] lg:flex-col [&::-webkit-scrollbar]:hidden">
              <li className="shrink-0 lg:w-full">
                <button
                  type="button"
                  onClick={() => onSelectChapter("")}
                  aria-current={activeChapter === "" ? "true" : undefined}
                  className={`min-h-11 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors lg:w-full lg:rounded-lg lg:px-3 lg:text-start ${
                    activeChapter === ""
                      ? "font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {ui.allChapters[lang]}
                  <span className="ms-1.5 text-[13px] tabular-nums text-muted-foreground">
                    {chapters.reduce((n, c) => n + c.count, 0)}
                  </span>
                </button>
              </li>
              {chapters.map((ch) => {
                const on = ch.key === activeChapter
                return (
                  <li key={ch.key} className="shrink-0 lg:w-full">
                    <button
                      type="button"
                      onClick={() => onSelectChapter(on ? "" : ch.key)}
                      aria-current={on ? "true" : undefined}
                      className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[13px] whitespace-nowrap transition-colors lg:w-full lg:justify-between lg:rounded-lg lg:px-3 ${
                        on
                          ? "bg-secondary font-semibold text-foreground"
                          : "font-medium text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span className="lg:truncate">{ch.name[lang]}</span>
                      <span className="text-[13px] tabular-nums text-muted-foreground">{ch.count}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </nav>
  )
}
