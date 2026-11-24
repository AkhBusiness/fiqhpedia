"use client"

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import type { SchoolKey } from "@/lib/fiqh-data"
import type { SchoolFilter } from "@/components/school-selector-modal"
import type { ViewMode } from "@/components/issue-card"
import type { ScopeFilter } from "@/components/filter-bar"

interface AppState {
  theme: "dark" | "light"
  setTheme: (v: "dark" | "light") => void

  activeCategory: string
  setActiveCategory: (v: string) => void
  /** The chapter filter inside the open book, and how far a search reaches.
   *  Held here, not in the shell: opening an issue is a navigation now, and
   *  a reader who narrowed to a chapter, opened one, and came back found
   *  the whole book again. Still not saved across visits — it is a moment's
   *  choice while browsing, not a preference. */
  activeChapter: string
  setActiveChapter: (v: string) => void
  searchScope: "all" | "book" | "chapter"
  setSearchScope: (v: "all" | "book" | "chapter") => void
  filter: SchoolFilter
  setFilter: (v: SchoolFilter) => void
  query: string
  setQuery: (v: string) => void
  scope: ScopeFilter
  setScope: (v: ScopeFilter) => void
  viewMode: ViewMode
  setViewMode: (v: ViewMode) => void

  /** Onboarding lives here too: picking a language navigates, and anything
   *  held below the router would be destroyed mid-flow and reopen at step 1. */
  onboardingOpen: boolean
  setOnboardingOpen: (v: boolean) => void
  onboardingStep: 1 | 2
  setOnboardingStep: (v: 1 | 2) => void
  /** True once we have decided whether to show onboarding, so that later
   *  navigations never re-trigger the check and ask again. */
  onboardingSettled: boolean
  setOnboardingSettled: (v: boolean) => void
}

const Ctx = createContext<AppState | null>(null)

/**
 * State that must outlive a route change.
 *
 * Sections and languages are URL segments now, so moving between them
 * remounts the page. Anything kept in the page — the search box, the chosen
 * school, the onboarding step — was being reset on every tab click. Mounted
 * in the root layout, which is the one thing the router never unmounts.
 */
const THEME_KEY = "fiqh:theme"

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark")
  // The theme used to live only in memory, so a reader who chose light got
  // dark again on every visit. Read after hydration (the static HTML is
  // dark), written on every change.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY)
      if (saved === "light" || saved === "dark") setTheme(saved)
    } catch {
      /* private browsing */
    }
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* private browsing */
    }
  }, [theme])
  // الطهارة لا الإيمان: أول أبواب الفقه العملي، وأكثرها مسائل،
  // وفصولها تُظهر فلتر الفصول من أول زيارة.
  const [activeCategory, setActiveCategory] = useState("taharah")
  const [activeChapter, setActiveChapter] = useState("")
  const [searchScope, setSearchScope] = useState<"all" | "book" | "chapter">("all")
  const [filter, setFilterState] = useState<SchoolFilter>({ mode: "all" })
  // The school view is a preference, not a moment's choice. It lived only in
  // memory, and the only path that wrote it to storage was the country
  // picker — so a reader who chose «الحنبلي» directly got all four schools
  // back on the next reload. Every choice is saved now, by whichever control
  // made it, and read back once after hydration.
  useEffect(() => {
    const saved = readFilter()
    if (saved) setFilterState(saved)
  }, [])
  const setFilter = useCallback((f: SchoolFilter) => {
    setFilterState(f)
    writeFilter(f)
  }, [])
  const [query, setQuery] = useState("")
  const [scope, setScope] = useState<ScopeFilter>("all")
  const [viewMode, setViewMode] = useState<ViewMode>("academic")
  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const [onboardingStep, setOnboardingStep] = useState<1 | 2>(1)
  const [onboardingSettled, setOnboardingSettled] = useState(false)

  return (
    <Ctx.Provider
      value={{
        theme, setTheme,
        activeCategory, setActiveCategory,
        activeChapter, setActiveChapter,
        searchScope, setSearchScope,
        filter, setFilter,
        query, setQuery,
        scope, setScope,
        viewMode, setViewMode,
        onboardingOpen, setOnboardingOpen,
        onboardingStep, setOnboardingStep,
        onboardingSettled, setOnboardingSettled,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

const FILTER_KEY = "fiqh:filter"
const PREF_KEY = "fiqh:preference"
const SCHOOL_KEYS: SchoolKey[] = ["hanafi", "maliki", "shafii", "hanbali"]

/** The saved view, or the school of the older preference record. Storage is
 *  user-editable, so anything not of a shape we write is ignored. */
function readFilter(): SchoolFilter | null {
  try {
    const v = JSON.parse(localStorage.getItem(FILTER_KEY) ?? "null")
    if (v?.mode === "all") return { mode: "all" }
    if (v?.mode === "single" && SCHOOL_KEYS.includes(v.school)) return { mode: "single", school: v.school }
    if (
      v?.mode === "dual" &&
      Array.isArray(v.schools) &&
      v.schools.length === 2 &&
      v.schools.every((s: unknown) => SCHOOL_KEYS.includes(s as SchoolKey))
    ) {
      return { mode: "dual", schools: [v.schools[0], v.schools[1]] }
    }
    const pref = JSON.parse(localStorage.getItem(PREF_KEY) ?? "null")
    if (SCHOOL_KEYS.includes(pref?.school)) return { mode: "single", school: pref.school }
  } catch {
    /* private browsing, or a value we did not write */
  }
  return null
}

/** Saves the view, and keeps `fiqh:preference.school` in step with it: the
 *  quiz and the PDF builder read the reader's school from there. */
function writeFilter(f: SchoolFilter) {
  try {
    localStorage.setItem(FILTER_KEY, JSON.stringify(f))
    const pref = JSON.parse(localStorage.getItem(PREF_KEY) ?? "null") ?? { country: null, school: null }
    pref.school = f.mode === "single" ? f.school : null
    localStorage.setItem(PREF_KEY, JSON.stringify(pref))
    window.dispatchEvent(new Event("fiqh:preference-changed"))
  } catch {
    /* the choice still holds for this visit */
  }
}

export function useAppState(): AppState {
  const v = useContext(Ctx)
  if (!v) throw new Error("useAppState must be used inside AppStateProvider")
  return v
}
