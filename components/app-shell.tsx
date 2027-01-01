"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { SchoolTabs } from "@/components/school-tabs"
import { SiteHeader, ThemeSwitch } from "@/components/site-header"
import type { ViewMode } from "@/components/issue-card"
import type { Section } from "@/components/nav-modal"
import { SectionTabs } from "@/components/section-tabs"
import type { SchoolFilter } from "@/components/school-selector-modal"
import { type FullArticle, type FullIssue, type Lang, type Localized, rtlLangs, schools, type TheologyProof, ui,
  type RawIssue,
  toIssue,
} from "@/lib/fiqh-data"
import { useLive } from "@/lib/live"
import { entryPath, sectionPath } from "@/lib/site"
import { useBookmarks } from "@/hooks/use-bookmarks"
import { usePreference } from "@/hooks/use-preference"
import { useSite } from "@/components/site-state"
import { useAppState } from "@/components/app-state"

/*
 * Each section and each modal is its own chunk, fetched when first shown.
 * The shell used to carry all of them on every page — the glossary, the
 * guides, the share-card canvas, the country picker — so a reader opening
 * one ruling downloaded the machinery of five tabs they had not opened.
 * Sections keep server rendering (their HTML is in the page); modals are
 * closed on arrival and need no HTML at all.
 */
const IssueCard = dynamic(() => import("@/components/issue-card").then((m) => m.IssueCard))
const ArticleView = dynamic(() => import("@/components/article-view").then((m) => m.ArticleView))
const BookView = dynamic(() => import("@/components/book-view").then((m) => m.BookView))
const ProofView = dynamic(() => import("@/components/proof-view").then((m) => m.ProofView))
const FiqhSection = dynamic(() => import("@/components/fiqh-section").then((m) => m.FiqhSection))
const HomeSection = dynamic(() => import("@/components/home-section").then((m) => m.HomeSection))
const TheologySection = dynamic(() => import("@/components/theology-section").then((m) => m.TheologySection))
const ArticlesSection = dynamic(() => import("@/components/articles-section").then((m) => m.ArticlesSection))
const GlossarySection = dynamic(() => import("@/components/glossary-section").then((m) => m.GlossarySection))
const AboutSection = dynamic(() => import("@/components/about-section").then((m) => m.AboutSection))
const SourcesSection = dynamic(() => import("@/components/sources-section").then((m) => m.SourcesSection))
const ChangelogSection = dynamic(() => import("@/components/changelog-section").then((m) => m.ChangelogSection))
const QuizSection = dynamic(() => import("@/components/quiz-section").then((m) => m.QuizSection))
const AccountSection = dynamic(() => import("@/components/account-section").then((m) => m.AccountSection))
const LearnSection = dynamic(() => import("@/components/learn-section").then((m) => m.LearnSection))
const GlobalSearch = dynamic(() => import("@/components/global-search").then((m) => m.GlobalSearch), { ssr: false })
const ShareCardModal = dynamic(() => import("@/components/share-card-modal").then((m) => m.ShareCardModal), { ssr: false })
const SchoolSelectorModal = dynamic(
  () => import("@/components/school-selector-modal").then((m) => m.SchoolSelectorModal),
  { ssr: false },
)

/** One entry rendered on its own page, in place of the section's list. */
/** A neighbour in the chapter: enough for a link, computed at build time. */
export interface Neighbour {
  ref: string
  title: Localized
}

export type Entry =
  | { kind: "issue"; issue: FullIssue; prev: Neighbour | null; next: Neighbour | null }
  | { kind: "article"; article: FullArticle }
  | { kind: "proof"; proof: TheologyProof }
  | { kind: "book"; bookId: string }

interface AppShellProps {
  /** From the route. The URL is the source of truth for both. */
  lang: Lang
  section: Section
  /**
   * Set by the per-entry routes (/ar/fiqh/F109 and friends). The shell keeps
   * its header, tabs, search and modals; only the middle changes. Read at
   * build time by a server component, so the full text arrives as a prop
   * and never through the client bundle.
   */
  entry?: Entry
}

/**
 * The whole application below the route layer.
 *
 * `lang` and `section` are props, not state: they live in the URL so that a
 * shared link reopens the same section in the same language. Changing either
 * is a navigation, which is what makes the back button work between tabs.
 */
export function AppShell({ lang, section, entry: built }: AppShellProps) {
  const router = useRouter()
  const edited = useLive(built && built.kind !== "book" ? liveKey(built) : null)
  const entry = built && edited ? withEdit(built, edited) : built

  /** Navigate to a section, keeping the current language. */
  const go = (next: Section) =>
    router.push(next === "home" ? `/${lang}` : `/${lang}/${next}`)

  /** Switch language, staying on the same section. */
  const setLang = (next: Lang) =>
    router.push(
      entry
        ? entry.kind === "book"
          ? `/${next}/fiqh/${entry.bookId}`
          : entryPath(next, entryRef(entry))
        : section === "home"
          ? `/${next}`
          : `/${next}/${section}`,
    )

  const [schoolModalOpen, setSchoolModalOpen] = useState(false)
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false)
  const [searchSeed, setSearchSeed] = useState("")
  const {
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
  } = useAppState()
  const [shareIssue, setShareIssue] = useState<FullIssue | null>(null)
  const { count: savedCount, toggle, isBookmarked } = useBookmarks()
  const { off } = useSite()
  const { pref, hydrated: prefHydrated, save: savePref } = usePreference()
  const dir = rtlLangs.includes(lang) ? "rtl" : "ltr"

  // Remember the language the visitor is actually reading in, so that a later
  // visit to the bare "/" lands on it. Written here rather than in the picker
  // because arriving on /ru from a shared link is a choice too.
  useEffect(() => {
    try {
      window.localStorage.setItem("fiqhpedia:lang", lang)
    } catch {
      // Private browsing may refuse; the redirect falls back to the browser.
    }
  }, [lang])

  useEffect(() => {
    const root = document.documentElement
    root.lang = lang
    root.dir = dir
    root.classList.toggle("dark", theme === "dark")
    root.classList.toggle("light", theme === "light")
  }, [lang, dir, theme])

  // Apply the stored preference once, after hydration.
  // Runs once per session, not once per mount: every section click is a
  // navigation now, and re-checking on each one asked again and again.
  useEffect(() => {
    if (!prefHydrated || onboardingSettled) return
    setOnboardingSettled(true)
    if (pref.school) setFilter({ mode: "single", school: pref.school })
    // No modal on arrival. It stood between every first-time reader and the
    // page — including one who came from a shared link to a single ruling —
    // and asked first for a language the URL had already settled. The
    // invitation to pick a school is the banner below: visible, skippable,
    // and never in the way of the content.
  }, [prefHydrated, onboardingSettled, pref.school, pref.country, setFilter, setOnboardingOpen, setOnboardingSettled])

  // Deep link: /#F12 was the only address an entry had. Each now has a page
  // of its own, so the old form is carried there — a link someone shared or
  // bookmarked last month keeps working, it just arrives somewhere better.
  useEffect(() => {
    const applyHash = () => {
      const key = window.location.hash.replace("#", "").trim().toUpperCase()
      if (!key) return
      // The index is not on this page; fetch it for the one lookup.
      import("@/lib/fiqh-index").then((m) => {
        const found = m.findByRef(key)
        if (!found) return
        router.replace(entryPath(lang, found.kind === "proof" ? found.ref : found.item.ref))
      })
    }
    applyHash()
    window.addEventListener("hashchange", applyHash)
    return () => window.removeEventListener("hashchange", applyHash)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark")

  const visibleSchools = useMemo(() => {
    if (filter.mode === "single") return [filter.school]
    if (filter.mode === "dual") return filter.schools
    return undefined
  }, [filter])

  const filterLabel = useMemo(() => {
    if (filter.mode === "all") return ui.allSchools[lang]
    if (filter.mode === "single") {
      return schools.find((s) => s.key === filter.school)?.name[lang] ?? ""
    }
    return filter.schools.map((k) => schools.find((s) => s.key === k)?.name[lang]).join(" · ")
  }, [filter, lang])

  return (
    <div dir={dir} className="relative min-h-dvh bg-background pb-[calc(4rem+env(safe-area-inset-bottom))] font-sans text-foreground sm:pb-0">
      <GlobalSearch
        lang={lang}
        open={globalSearchOpen}
        onClose={() => {
          setGlobalSearchOpen(false)
          setSearchSeed("")
        }}
        initialQuery={searchSeed}
        onOpenBook={(id) => {
          setActiveCategory(id)
          setActiveChapter("")
          setScope("all")
          setQuery("")
          go("fiqh")
        }}
        onOpenEntry={(href) => router.push(href)}
        onNavigate={(target, anchor) => {
          go(target)
          if (target === "fiqh") {
            // Clear any narrowing, or the card the reader picked may sit
            // outside the open book and never appear.
            setQuery("")
            setScope("all")
            setActiveChapter("")
          }
          if (anchor) {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                document
                  .getElementById(anchor)
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              })
            })
          }
        }}
      />

      {/* The masthead is the deep green in both themes, so it carries the dark
          token set itself; everything inside reads its colours from there. */}
      <div className="dark sticky top-0 z-30 bg-[#0a2f2b] text-foreground">
        <SiteHeader
          lang={lang}
          onLangChange={setLang}
          onOpenSearch={() => setGlobalSearchOpen(true)}
          theme={theme}
          onThemeToggle={toggleTheme}
          schoolLabel={filter.mode === "all" ? ui.allSchoolsShort[lang] : filterLabel}
          schoolShort={filter.mode === "all" ? ui.schoolsFour[lang] : filterLabel}
          onOpenSchool={() => setSchoolModalOpen(true)}
        />
        <SectionTabs lang={lang} active={section} />
      </div>

      {entry?.kind === "issue" && off.has(entry.issue.ref) ? (
        <main className="mx-auto flex min-h-72 w-full max-w-6xl flex-col items-center justify-center gap-4 px-4 text-center">
          <meta name="robots" content="noindex" />
          <h1 className="text-2xl font-bold">{ui.issueHidden[lang]}</h1>
          <Link href={`/${lang}/fiqh`} className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-base font-bold text-primary-foreground">{ui.fiqhSection[lang]}</Link>
        </main>
      ) : entry?.kind === "issue" ? (
        <main>
          <IssueCard
            issue={entry.issue}
            lang={lang}
            visibleSchools={visibleSchools}
            layout={filter.mode === "dual" ? "split" : "grid"}
            viewMode={viewMode}
            bookmarked={isBookmarked(entry.issue.id)}
            onToggleBookmark={toggle}
            onShare={setShareIssue}
            schoolTabs={<SchoolTabs lang={lang} filter={filter} onChange={setFilter} />}
          />
          <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
            <ChapterNav lang={lang} prev={entry.prev && off.has(entry.prev.ref) ? null : entry.prev} next={entry.next && off.has(entry.next.ref) ? null : entry.next} />
          </div>
        </main>
      ) : entry ? (
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {entry.kind !== "book" ? <EntryNav lang={lang} entry={entry} /> : null}
          {entry.kind === "book" ? (
            <BookView bookId={entry.bookId} lang={lang} />
          ) : entry.kind === "article" ? (
            <ArticleView article={entry.article} lang={lang} />
          ) : (
            <ProofView proof={entry.proof} lang={lang} />
          )}
        </main>
      ) : section === "home" ? (
        <main>
          <HomeSection
            lang={lang}
            onGo={go}
            onSearch={(q) => {
              setSearchSeed(q)
              setGlobalSearchOpen(true)
            }}
          />
        </main>
      ) : section === "fiqh" ? (
        <FiqhSection lang={lang} go={go} filterLabel={filterLabel} onOpenSchoolModal={() => setSchoolModalOpen(true)} />
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {section === "aqidah" ? (
            <TheologySection lang={lang} />
          ) : section === "articles" ? (
            <ArticlesSection lang={lang} />
          ) : section === "glossary" ? (
            <GlossarySection lang={lang} visibleSchools={visibleSchools} />
          ) : section === "about" ? (
            <AboutSection lang={lang} />
          ) : section === "sources" ? (
            <SourcesSection lang={lang} />
          ) : section === "changelog" ? (
            <ChangelogSection lang={lang} />
          ) : section === "account" ? (
            <AccountSection lang={lang} onLang={setLang} />
          ) : section === "quiz" ? (
            <QuizSection lang={lang} />
          ) : (
            <LearnSection lang={lang} />
          )}
        </main>
      )}

      <footer className="mt-4 border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <ThemeSwitch lang={lang} theme={theme} onThemeToggle={toggleTheme} className="mx-auto mb-4 w-fit lg:hidden" />
          <p className="mb-3 text-center text-[13px] text-muted-foreground sm:hidden">
            <span className="me-1.5 rounded-full border border-current px-2 py-0.5 font-semibold text-gold">{ui.betaTag[lang]}</span>
            {ui.betaNote[lang]}
          </p>
          <nav className="mb-3 flex flex-wrap justify-center gap-x-5 gap-y-1" aria-label={ui.aboutSection[lang]}>
            <Link href={`/${lang}/about`} className="inline-flex min-h-11 min-w-11 items-center justify-center text-[13px] font-semibold text-muted-foreground hover:text-foreground">
              {ui.aboutSection[lang]}
            </Link>
            <Link href={`/${lang}/sources`} className="inline-flex min-h-11 min-w-11 items-center justify-center text-[13px] font-semibold text-muted-foreground hover:text-foreground">
              {ui.sourcesSection[lang]}
            </Link>
            <Link href={`/${lang}/changelog`} className="inline-flex min-h-11 min-w-11 items-center justify-center text-[13px] font-semibold text-muted-foreground hover:text-foreground">
              {ui.changelogSection[lang]}
            </Link>
            <Link href={`/${lang}/quiz`} className="inline-flex min-h-11 min-w-11 items-center justify-center text-[13px] font-semibold text-muted-foreground hover:text-foreground">
              {ui.quizSection[lang]}
            </Link>
          </nav>
          <p className="text-pretty text-center text-[13px] leading-relaxed text-muted-foreground">{ui.footer[lang]}</p>
        </div>
      </footer>

      <SchoolSelectorModal
        open={schoolModalOpen}
        onClose={() => setSchoolModalOpen(false)}
        lang={lang}
        onApply={setFilter}
        selectedCountry={pref.country ?? undefined}
        onCountryPick={(country, school) => savePref({ country: country.code, school })}
      />
      <ShareCardModal
        issue={shareIssue}
        lang={lang}
        visibleSchools={visibleSchools}
        onClose={() => setShareIssue(null)}
      />
      <SchoolSelectorModal
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        lang={lang}
        onboarding
        withLanguageStep
        step={onboardingStep}
        onStepChange={setOnboardingStep}
        onLangChange={setLang}
        selectedCountry={pref.country ?? undefined}
        onCountryPick={(country, school) => savePref({ country: country.code, school })}
        onApply={(f) => {
          setFilter(f)
          setOnboardingOpen(false)
          // Stay where they are. Forcing them into the fiqh tab dropped
          // newcomers straight onto Iman rulings before they saw the home page.
        }}
      />
    </div>
  )
}

/**
 * Previous and next issue within the same chapter, at the foot of the page.
 * A reader who arrived from a search or a shared link has no list to go
 * back to; the chapter is the natural thing to read on through. The pair is
 * computed by the page at build time (`chapterNeighbours`), so this page
 * does not carry the index to find two titles.
 */
function ChapterNav({ lang, prev, next }: { lang: Lang; prev: Neighbour | null; next: Neighbour | null }) {
  const isRtl = rtlLangs.includes(lang)
  const Prev = isRtl ? ChevronRight : ChevronLeft
  const Next = isRtl ? ChevronLeft : ChevronRight
  if (!prev && !next) return null
  const cls =
    "flex min-h-14 min-w-0 flex-1 flex-col gap-0.5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 transition-colors hover:border-white/25 hover:bg-white/[0.06]"
  return (
    <nav aria-label={ui.inChapterNav[lang]} className="mt-6 flex gap-2">
      {prev ? (
        <Link href={entryPath(lang, prev.ref)} className={cls}>
          <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
            <Prev className="size-3.5" aria-hidden="true" />
            {ui.prevIssue[lang]}
          </span>
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">{prev.title[lang]}</span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
      {next ? (
        <Link href={entryPath(lang, next.ref)} className={`${cls} items-end text-end`}>
          <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
            {ui.nextIssue[lang]}
            <Next className="size-3.5" aria-hidden="true" />
          </span>
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">{next.title[lang]}</span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
    </nav>
  )
}

const liveKey = (entry: Exclude<Entry, { kind: "book" }>) => (entry.kind === "proof" ? `theology-${entry.proof.id}` : entryRef(entry))

/** The entry with the owner's published edit in it, when the page was built before he made it. */
function withEdit(entry: Entry, data: Record<string, unknown>): Entry {
  if (entry.kind === "issue") {
    const { number, addedAt } = entry.issue
    return { ...entry, issue: { ...toIssue({ addedAt, ...data, number } as unknown as RawIssue), ref: entry.issue.ref } as FullIssue }
  }
  if (entry.kind === "article") return { ...entry, article: { ...entry.article, ...data } as typeof entry.article }
  if (entry.kind === "proof") return { ...entry, proof: { ...entry.proof, ...data } as typeof entry.proof }
  return entry
}

function entryRef(entry: Entry): string {
  return entry.kind === "issue"
    ? entry.issue.ref
    : entry.kind === "article"
      ? entry.article.ref
      : entry.kind === "proof"
        ? entry.proof.ref
        : entry.bookId
}

/** The way back to the list the entry belongs to, and the view controls an issue needs. */
function EntryNav({ lang, entry }: { lang: Lang; entry: Exclude<Entry, { kind: "book" | "issue" }> }) {
  const isRtl = rtlLangs.includes(lang)
  const Back = isRtl ? ChevronRight : ChevronLeft
  const ref = entryRef(entry)
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <Link
        href={sectionPath(lang, ref)}
        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-4 text-sm font-semibold text-foreground transition-colors hover:border-white/25 hover:bg-white/10"
      >
        <Back className="size-4" aria-hidden="true" />
        {ui.backToIndex[lang]}
      </Link>
      <span className="text-[13px] text-muted-foreground">{ui.entryShareHint[lang]}</span>
    </div>
  )
}
