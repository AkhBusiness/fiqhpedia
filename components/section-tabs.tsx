"use client"

import Link from "next/link"
import { BookMarked, BookOpen, FileText, GraduationCap, Home, Sparkles } from "lucide-react"
import type { Section } from "@/components/nav-modal"
import { type Lang, ui } from "@/lib/fiqh-data"

interface SectionTabsProps {
  lang: Lang
  active: Section
}

/**
 * Persistent, always-visible section switcher.
 *
 * Replaces the hidden nav modal: the three top-level areas of the site were
 * only discoverable after opening a dialog, so most visitors never learned
 * that the creed and new-Muslim sections existed at all.
 *
 * On phones the six sections are a bar at the bottom of the screen, under
 * the thumb and always there: all six, none behind a "more" button, because
 * hidden navigation is used about half as often as visible (NN/g). It was a
 * 3×2 grid at the top, which with the header took a third of the first
 * screen before any content. From sm up it is the second row of the header.
 */
export function SectionTabs({ lang, active }: SectionTabsProps) {
  const items: { key: Section; icon: typeof BookOpen; label: string; short?: string; desc: string }[] = [
    { key: "home", icon: Home, label: ui.homeSection[lang], desc: ui.homeSectionDesc[lang] },
    { key: "fiqh", icon: BookOpen, label: ui.fiqhSection[lang], short: ui.navFiqh[lang], desc: ui.fiqhSectionDesc[lang] },
    { key: "aqidah", icon: Sparkles, label: ui.aqidahSection[lang], short: ui.navAqidah[lang], desc: ui.aqidahSectionDesc[lang] },
    { key: "articles", icon: FileText, label: ui.articlesSection[lang], desc: ui.articlesSectionDesc[lang] },
    { key: "glossary", icon: BookMarked, label: ui.glossarySection[lang], desc: ui.glossarySectionDesc[lang] },
    { key: "learn", icon: GraduationCap, label: ui.learnSection[lang], short: ui.navLearn[lang], desc: ui.learnSectionDesc[lang] },
  ]

  return (
    <nav
      aria-label={ui.sections[lang]}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-[#061f1c] pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-6 px-1 py-1.5 [scrollbar-width:none] sm:flex sm:gap-5 sm:overflow-x-auto sm:px-6 sm:py-0 lg:gap-8">
        {items.map((item) => {
          const isActive = item.key === active
          const Icon = item.icon
          return (
            <Link
              key={item.key}
              href={item.key === "home" ? `/${lang}` : `/${lang}/${item.key}`}
              aria-current={isActive ? "page" : undefined}
              title={item.desc}
              className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 text-[13px] font-semibold transition-colors sm:shrink-0 sm:flex-row sm:gap-2 sm:border-b-[3px] sm:text-[15px] ${
                isActive ? "border-primary text-gold" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-5 shrink-0 sm:size-4.5" aria-hidden="true" />
              <span className="max-w-full truncate leading-tight xl:hidden">{item.short ?? item.label}</span>
              <span className="whitespace-nowrap max-xl:hidden">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
