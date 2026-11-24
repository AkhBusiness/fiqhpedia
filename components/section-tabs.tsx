"use client"

import { BookMarked, BookOpen, FileText, GraduationCap, Home, Sparkles } from "lucide-react"
import type { Section } from "@/components/nav-modal"
import { type Lang, ui } from "@/lib/fiqh-data"

interface SectionTabsProps {
  lang: Lang
  active: Section
  onSelect: (section: Section) => void
}

/**
 * Persistent, always-visible section switcher.
 *
 * Replaces the hidden nav modal: the three top-level areas of the site were
 * only discoverable after opening a dialog, so most visitors never learned
 * that the creed and new-Muslim sections existed at all.
 *
 * On phones the six sections sit in a 3×2 grid, all of them on screen.
 * The bar used to scroll sideways there, and «مقالات» and the rest sat past
 * the edge where nobody looked — Baymard found the same with horizontal
 * tabs on mobile, and NN/g measured hidden navigation used about half as
 * often as visible. The grid is not sticky below sm (two rows would eat the
 * screen); from sm up the bar is one sticky row as before.
 */
export function SectionTabs({ lang, active, onSelect }: SectionTabsProps) {
  const items: { key: Section; icon: typeof BookOpen; label: string; desc: string }[] = [
    { key: "home", icon: Home, label: ui.homeSection[lang], desc: ui.homeSectionDesc[lang] },
    { key: "fiqh", icon: BookOpen, label: ui.fiqhSection[lang], desc: ui.fiqhSectionDesc[lang] },
    { key: "aqidah", icon: Sparkles, label: ui.aqidahSection[lang], desc: ui.aqidahSectionDesc[lang] },
    { key: "articles", icon: FileText, label: ui.articlesSection[lang], desc: ui.articlesSectionDesc[lang] },
    { key: "glossary", icon: BookMarked, label: ui.glossarySection[lang], desc: ui.glossarySectionDesc[lang] },
    { key: "learn", icon: GraduationCap, label: ui.learnSection[lang], desc: ui.learnSectionDesc[lang] },
  ]

  return (
    <nav
      aria-label={ui.sections[lang]}
      className="z-20 border-b border-white/10 bg-background/80 backdrop-blur-md sm:sticky sm:top-[69px]"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-3 gap-1 px-2 py-2 sm:flex sm:gap-1 sm:px-6 sm:py-0">
        {items.map((item) => {
          const isActive = item.key === active
          const Icon = item.icon
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              aria-current={isActive ? "page" : undefined}
              title={item.desc}
              className={`relative flex min-h-11 min-w-0 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 sm:flex-row text-[13px] font-semibold transition-colors sm:justify-start sm:gap-2 sm:rounded-none sm:px-4 sm:py-3.5 sm:text-sm ${
                isActive
                  ? "bg-white/10 text-foreground sm:bg-transparent"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="text-center leading-tight sm:whitespace-nowrap">{item.label}</span>
              {/* active underline */}
              <span
                aria-hidden="true"
                className={`absolute inset-x-2 bottom-0 hidden h-0.5 rounded-full transition-opacity sm:block ${
                  isActive ? "bg-foreground opacity-100" : "opacity-0"
                }`}
              />
            </button>
          )
        })}
      </div>
    </nav>
  )
}
