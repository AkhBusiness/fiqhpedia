"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { ArrowLeft, ArrowRight, BookMarked, BookOpen, FileText, GraduationCap, ListChecks, Search, Sparkles } from "lucide-react"
import featuredJson from "@/data/featured.json"
import { useSite } from "@/components/site-state"
import type { Section } from "@/components/nav-modal"
import {
  categories,
  displayRef,
  gradeLabels,
  isRecentlyAdded,
  type Lang,
  type Localized,
  rtlLangs,
  type SchoolKey,
  schools,
  siteCounts,
  ui,
} from "@/lib/fiqh-data"
import { articles, bookCounts, recentlyAdded } from "@/lib/fiqh-index"
import { entryPath } from "@/lib/site"

interface HomeSectionProps {
  lang: Lang
  onGo: (section: Section) => void
  /** Open the site search with this text already typed. */
  onSearch: (query: string) => void
}

interface Featured {
  ref: string
  id: string
  bookId: string
  chapter?: Localized | null
  title: Localized
  summary: Localized
  rulings: Record<SchoolKey, { grade: string; lead: Localized }>
}

const SiteNumbers = dynamic(() => import("@/components/site-numbers").then((m) => m.SiteNumbers), { ssr: false })

const featured = (featuredJson as { featured: Featured | null }).featured

/**
 * The landing page, in the order a first visit asks its questions:
 * what is this — one line; how do I look something up — a search box;
 * is it any good — a real issue with its four rulings, not a paragraph
 * claiming there are some. Then the books with their counts, the way in for
 * a newcomer, and the latest additions. The explanations that used to sit
 * above all this ("why we ask your country", "this is not a fatwa service")
 * are still here, at the end, where a reader who wants them will look.
 */
export function HomeSection({ lang, onGo, onSearch }: HomeSectionProps) {
  const { off, badges, numbers } = useSite()
  const counts = bookCounts(off)
  const [q, setQ] = useState("")
  // «الإسلام من منابعه — فقهاً وعقيدةً وسيرة»: the claim, then what it covers.
  const [claim, covers] = ui.appSubtitle[lang].split(/\s—\s|:\s/)
  const isRtl = rtlLangs.includes(lang)
  const Arrow = isRtl ? ArrowLeft : ArrowRight
  const recent = recentlyAdded(5, off)
  // Client-only: avoid hydration mismatch on "new" badges (React #418).
  // The static HTML renders no badges; they appear after mount.
  const [clientNow, setClientNow] = useState<Date | null>(null)
  useEffect(() => { setClientNow(new Date()) }, [])
  const books = categories.filter((c) => (counts[c.id] ?? 0) > 0)
  const empty = categories.filter((c) => (counts[c.id] ?? 0) === 0)
  const issueTotal = Object.values(counts).reduce((a, b) => a + b, 0)
  // One article to open each chapter: the first in reading order. Six links
  // show the range of the articles better than the six newest, which today
  // would all be from one chapter.
  const articleStarts = articles.filter(
    (a, i) => articles.findIndex((b) => (b.chapter?.ar ?? "") === (a.chapter?.ar ?? "")) === i,
  )
  const contents: { key: Section; icon: typeof BookOpen; label: string; desc: string; count?: number }[] = [
    { key: "fiqh", icon: BookOpen, label: ui.fiqhSection[lang], desc: ui.fiqhSectionDesc[lang], count: issueTotal },
    { key: "articles", icon: FileText, label: ui.articlesSection[lang], desc: ui.articlesSectionDesc[lang], count: articles.length },
    { key: "aqidah", icon: Sparkles, label: ui.aqidahSection[lang], desc: ui.aqidahSectionDesc[lang], count: siteCounts.proofs },
    { key: "glossary", icon: BookMarked, label: ui.glossarySection[lang], desc: ui.glossarySectionDesc[lang], count: siteCounts.terms },
    { key: "learn", icon: GraduationCap, label: ui.learnSection[lang], desc: ui.learnSectionDesc[lang] },
    { key: "quiz", icon: ListChecks, label: ui.quizSection[lang], desc: ui.quizSectionDesc[lang] },
  ]

  return (
    <>
      {/* ── What this is, and the way to ask it something ─────────────── */}
      <section className="dark zellige text-foreground">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 pb-7 pt-4 sm:px-6 sm:py-12 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <h1 className="text-balance text-4xl font-bold leading-snug text-white sm:text-5xl sm:leading-snug">{claim}</h1>
            {covers ? <p className="mt-1 text-pretty text-lg text-muted-foreground sm:text-2xl">{covers}</p> : null}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              onSearch(q)
            }}
          >
            <label className="relative block">
              <span className="sr-only">{ui.globalSearch[lang]}</span>
              <Search className="pointer-events-none absolute inset-y-0 start-5 my-auto size-5 text-[#0f463f]" aria-hidden="true" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onFocus={() => onSearch(q)}
                placeholder={ui.homeSearchPlaceholder[lang]}
                enterKeyHint="search"
                className="h-14 w-full text-ellipsis rounded-full bg-[#f3f6f1] ps-13 pe-5 text-base text-[#0b2e2b] placeholder:text-[#4a6660] focus:outline-none focus:ring-4 focus:ring-primary sm:h-16"
              />
            </label>
            <p className="mt-2.5 text-sm text-muted-foreground sm:px-5">{ui.homeSearchHint[lang]}</p>
          </form>
        </div>
      </section>

    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-8 sm:px-6 sm:py-11">
      {/* ── What is here: every section, named, counted, one line each ──── */}
      {/* A first visitor saw a search box and one fiqh issue, and nothing to
          say the site also has articles, proofs, a glossary and a quiz.
          NN/g's homepage guidelines: say what the site offers, and give a
          clear starting point for each main task. */}
      <section aria-labelledby="home-contents">
        <h2 id="home-contents" className="text-[23px] font-bold leading-snug text-foreground">{ui.homeContentsTitle[lang]}</h2>
        <p className="mt-0.5 text-[15px] text-muted-foreground">{ui.homeContentsDesc[lang]}</p>
        <ul className="mt-4 grid list-none grid-cols-2 gap-2.5 p-0 lg:grid-cols-3">
          {contents.map((c) => {
            const Icon = c.icon
            return (
              <li key={c.key}>
                <Link
                  href={`/${lang}/${c.key}`}
                  className="group flex h-full flex-col gap-1 rounded-2xl bg-card p-4 transition-colors hover:bg-accent"
                >
                  <span className="flex items-center justify-between gap-2 text-gold">
                    <Icon className="size-6.5 shrink-0" aria-hidden="true" />
                    {c.count ? <span className="tabular-nums text-lg font-bold">{c.count}</span> : null}
                  </span>
                  <span className="mt-1.5 text-pretty text-[17px] font-bold leading-snug text-foreground group-hover:underline">{c.label}</span>
                  <span className="text-pretty text-sm leading-relaxed text-muted-foreground">{c.desc}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {/* ── One real issue, the four schools side by side ──────────────── */}
      {featured && !off.has(featured.ref) ? (
        <section>
          <h2 className="text-[23px] font-bold leading-snug text-foreground">{ui.homeFeaturedTitle[lang]}</h2>
          <p className="mt-0.5 text-[15px] text-muted-foreground">{ui.homeFeaturedDesc[lang]}</p>

          <Link
            href={entryPath(lang, featured.ref)}
            className="group mt-4 block rounded-3xl bg-card p-4 sm:p-6"
          >
            <span className="block text-sm text-gold">
              {displayRef(featured.ref, lang)}
              {featured.chapter ? ` · ${featured.chapter[lang]}` : null}
            </span>
            <span className="mt-1 block text-balance text-xl font-bold leading-snug text-foreground sm:text-2xl">{featured.title[lang]}</span>
            <span className="mt-1.5 block text-pretty text-sm leading-relaxed text-muted-foreground">
              {featured.summary[lang]}
            </span>

            <span className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {schools.map((s) => {
                const r = featured.rulings[s.key]
                if (!r) return null
                return (
                  <span key={s.key} className="flex flex-col gap-1.5 rounded-xl bg-background p-3">
                    <span className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className={`rounded-lg px-2 py-0.5 text-sm font-bold ${s.color.solid}`}>{s.name[lang]}</span>
                      <span className="text-sm font-semibold text-foreground">{gradeLabels[r.grade]?.[lang] ?? r.grade}</span>
                    </span>
                    <span className="line-clamp-4 text-pretty text-[15px] leading-[1.7] text-foreground">{r.lead[lang]}</span>
                  </span>
                )
              })}
            </span>

            <span className="mt-4 inline-flex min-h-8 items-center gap-1.5 text-base font-semibold text-gold group-hover:underline">
              {ui.homeReadFull[lang]}
              <Arrow className="size-4" aria-hidden="true" />
            </span>
          </Link>
        </section>
      ) : null}

      {/* ── The books, with what each holds ────────────────────────────── */}
      <section>
        <h2 className="text-[23px] font-bold leading-snug text-foreground">{ui.homeBooksTitle[lang]}</h2>
        <p className="mt-0.5 text-[15px] text-muted-foreground">{ui.homeBooksDesc[lang]}</p>
        <ul className="mt-4 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-5">
          {books.map((c) => (
            <li key={c.id}>
              <Link
                href={`/${lang}/fiqh/${c.id}`}
                className="flex min-h-14 w-full items-center justify-between gap-2 rounded-xl bg-card px-4 text-start transition-colors hover:bg-accent"
              >
                <span className="text-base font-semibold text-foreground">{c.name[lang]}</span>
                <span className="tabular-nums text-base font-semibold text-gold">{counts[c.id]}</span>
              </Link>
            </li>
          ))}
          {empty.map((c) => (
            <li key={c.id}>
              <Link
                href={`/${lang}/fiqh/${c.id}`}
                title={ui.comingSoon[lang]}
                className="flex min-h-14 w-full items-center justify-between gap-2 rounded-xl border border-dashed border-input px-4 text-start transition-colors hover:border-white/25"
              >
                <span className="text-sm font-medium text-muted-foreground">{c.name[lang]}</span>
                <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[13px] font-bold text-muted-foreground">
                  {ui.comingSoon[lang]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-12 lg:grid-cols-2 lg:gap-14">
      {/* ── Articles: a first one from each chapter ────────────────────── */}
      {articleStarts.length > 0 ? (
        <section aria-labelledby="home-articles">
          <h2 id="home-articles" className="text-[23px] font-bold leading-snug text-foreground">{ui.articlesSection[lang]}</h2>
          <p className="mt-0.5 text-[15px] text-muted-foreground">{ui.homeArticlesDesc[lang]}</p>
          <ul className="mt-2 flex list-none flex-col p-0">
            {articleStarts.map((a) => (
              <li key={a.ref}>
                <Link
                  href={entryPath(lang, a.ref)}
                  className="flex min-h-16 w-full items-center gap-3 border-b border-border py-2.5 text-start transition-colors hover:text-gold"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {a.chapter ? <span className="text-sm text-gold">{a.chapter[lang]}</span> : null}
                  <span className="text-pretty text-base font-semibold leading-normal">{a.title[lang]}</span>
                  </span>
                  <Arrow className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={`/${lang}/articles`}
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-gold hover:underline"
          >
            {ui.homeAllArticles[lang]} ({articles.length})
            <Arrow className="size-4" aria-hidden="true" />
          </Link>
        </section>
      ) : null}

      <div className="flex flex-col gap-8">
      {/* ── Latest ─────────────────────────────────────────────────────── */}
      {recent.length > 0 ? (
        <section>
          <h2 className="text-[23px] font-bold leading-snug text-foreground">{ui.recentTitle[lang]}</h2>
          <p className="mt-0.5 text-[15px] text-muted-foreground">
            {ui.recentDesc[lang]}{" "}
            <Link href={`/${lang}/changelog`} className="font-semibold text-foreground/80 underline decoration-white/20 underline-offset-4 hover:text-foreground">
              {ui.changelogSection[lang]}
            </Link>
          </p>
          <ul className="mt-2 flex list-none flex-col p-0">
            {recent.map((i) => (
              <li key={i.id}>
                <Link
                  href={entryPath(lang, i.ref)}
                  className="flex min-h-16 w-full items-center gap-3 border-b border-border py-2.5 text-start transition-colors hover:text-gold"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold leading-normal">{i.title[lang]}</span>
                    {i.chapter ? (
                      <span className="block text-sm text-gold">{i.chapter[lang]}</span>
                    ) : null}
                  </span>
                  {(badges[i.ref] ? badges[i.ref] === "new" : clientNow && isRecentlyAdded(i.addedAt, clientNow)) ? (
                    <span className="shrink-0 rounded-md bg-emerald-700 px-2 py-0.5 text-[13px] font-bold text-white dark:bg-emerald-500 dark:text-emerald-950">
                      {ui.newTag[lang]}
                    </span>
                  ) : null}
                  <Arrow className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ── The way in for a newcomer ──────────────────────────────────── */}
      <section>
        <button
          type="button"
          onClick={() => onGo("learn")}
          className="group flex w-full flex-col items-start gap-1 rounded-3xl bg-primary p-5 text-start text-primary-foreground sm:px-6"
        >
          <span className="text-[23px] font-bold leading-snug">{ui.homeNewMuslimTitle[lang]}</span>
          <span className="text-pretty text-base leading-relaxed">{ui.homeNewMuslimBody[lang]}</span>
          <span className="mt-1 inline-flex min-h-8 items-center gap-1.5 text-base font-semibold group-hover:underline">
            {ui.homeNewMuslimAction[lang]}
            <Arrow className="size-4" aria-hidden="true" />
          </span>
        </button>
      </section>

      </div>
      </div>

      {numbers.length ? <SiteNumbers lang={lang} /> : null}

      {/* ── The rest of the site, and the two notes that used to lead ───── */}
      <section className="border-t border-white/10 pt-8">
        <div className="grid gap-6 text-[15px] leading-[1.8] text-muted-foreground sm:grid-cols-2">
          <p>
            <strong className="font-semibold text-foreground">{ui.homeNotTitle[lang]}</strong> — {ui.homeNotBody[lang]}
          </p>
          <p>
            <strong className="font-semibold text-foreground">{ui.homeWhyCountryTitle[lang]}</strong> —{" "}
            {ui.homeWhyCountryBody[lang]}
          </p>
        </div>
      </section>
    </div>
    </>
  )
}
