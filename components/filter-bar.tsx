"use client"

import { Bookmark, LayoutList, Search, X } from "lucide-react"
import { type Lang, ui } from "@/lib/fiqh-data"

export type ScopeFilter = "all" | "saved"
export type SearchScope = "all" | "book" | "chapter"

interface FilterBarProps {
  lang: Lang
  query: string
  onQueryChange: (q: string) => void
  scope: ScopeFilter
  onScopeChange: (s: ScopeFilter) => void
  savedCount: number
  resultCount: number
  /** How wide the query reaches. Only shown while a query is active. */
  searchScope: SearchScope
  onSearchScopeChange: (s: SearchScope) => void
  /** Name of the open book, and of the open chapter when there is one. */
  bookName: string
  chapterName: string
}

export function FilterBar({
  lang,
  query,
  onQueryChange,
  scope,
  onScopeChange,
  savedCount,
  resultCount,
  searchScope,
  onSearchScopeChange,
  bookName,
  chapterName,
}: FilterBarProps) {
  const searching = query.trim().length > 0
  // Narrowing is only offered where it means something: there is no "this
  // chapter" to narrow to until the reader has opened one.
  const scopes: { key: SearchScope; label: string }[] = [
    { key: "all", label: ui.searchScopeAll[lang] },
    { key: "book", label: bookName || ui.searchScopeBook[lang] },
    ...(chapterName ? [{ key: "chapter" as const, label: chapterName }] : []),
  ]

  return (
    <div className="mb-6 flex flex-col gap-3">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {/* Live search input */}
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={ui.searchPlaceholder[lang]}
          aria-label={ui.searchPlaceholder[lang]}
          className="h-11 w-full rounded-full border border-white/10 bg-white/[0.06] ps-10 pe-32 text-ellipsis text-base text-foreground placeholder:text-muted-foreground transition-colors focus:border-white/25 focus:outline-none focus:ring-2 focus:ring-white/10"
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label={ui.clearSearch[lang]}
            title={ui.clearSearch[lang]}
            className="absolute inset-y-0 end-1 my-auto flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <span className="pointer-events-none absolute inset-y-0 end-4 my-auto h-fit text-[13px] font-medium tabular-nums text-muted-foreground">
            {resultCount} {ui.searchResults[lang]}
          </span>
        )}
      </div>

      {/* All / Saved quick-filter tabs */}
      <div
        className="flex shrink-0 items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur-md"
        role="group"
        aria-label={ui.savedItems[lang]}
      >
        <button
          type="button"
          onClick={() => onScopeChange("all")}
          aria-pressed={scope === "all"}
          className={`flex items-center gap-1.5 rounded-full min-h-11 px-4 text-sm font-semibold transition-all duration-200 ${
            scope === "all" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-white"
          }`}
        >
          <LayoutList className="size-4" aria-hidden="true" />
          {ui.allSchools[lang]}
        </button>
        <button
          type="button"
          onClick={() => onScopeChange("saved")}
          aria-pressed={scope === "saved"}
          className={`flex items-center gap-1.5 rounded-full min-h-11 px-4 text-sm font-semibold transition-all duration-200 ${
            scope === "saved" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-white"
          }`}
        >
          <Bookmark className={`size-4 ${scope === "saved" ? "fill-current" : ""}`} aria-hidden="true" />
          {ui.savedItems[lang]}
          {savedCount > 0 ? (
            <span
              className={`text-[13px] font-semibold tabular-nums ${
                scope === "saved" ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {savedCount}
            </span>
          ) : null}
        </button>
      </div>
    </div>

    {/* Scope of the query. Hidden until there is a query, so the bar stays
        quiet during ordinary browsing. */}
    {searching ? (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">
          {ui.searchScopeLabel[lang]}
        </span>
        <div
          className="flex flex-wrap items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur-md"
          role="group"
          aria-label={ui.searchScopeLabel[lang]}
        >
          {scopes.map((sc) => (
            <button
              key={sc.key}
              type="button"
              onClick={() => onSearchScopeChange(sc.key)}
              aria-pressed={searchScope === sc.key}
              className={`max-w-[14rem] truncate rounded-full min-h-11 px-3.5 text-[13px] font-semibold transition-all duration-200 ${
                searchScope === sc.key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
        <span className="text-[13px] text-muted-foreground/70">{ui.searchFiqhOnly[lang]}</span>
      </div>
    ) : null}
    </div>
  )
}
