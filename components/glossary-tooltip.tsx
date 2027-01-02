"use client"

import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { ArrowUpRight, BookOpen } from "lucide-react"
import { buildMatcher, type Piece } from "@/lib/glossary-match"
import { type GlossaryTerm, glossaryAnchor, type Lang, normalizeSearch, ui, LANGS } from "@/lib/fiqh-data"

/*
 * The glossary arrives after the page, not with it. A ruling is readable
 * before its terms are underlined, and the 134 KB of definitions would
 * otherwise sit in front of every page's first paint. The text renders
 * plain, then once with its links when the list lands — the same order a
 * reader would want.
 */
let MATCH: ((text: string) => Piece<GlossaryTerm>[]) | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
function loadGlossary(): Promise<void> {
  if (!loading) {
    loading = import("@/lib/glossary-data").then((m) => {
      MATCH = buildMatcher(m.glossary, LANGS, normalizeSearch)
      listeners.forEach((fn) => fn())
    })
  }
  return loading
}
function useGlossaryLoaded(): boolean {
  const [ready, setReady] = useState(MATCH !== null)
  useEffect(() => {
    if (MATCH) return
    const fn = () => setReady(true)
    listeners.add(fn)
    // The underlines are an enhancement; the text reads fine without them.
    // Fetching the glossary (50 KB) the instant the page hydrates put its
    // parse and a re-render of every ruling inside the first second, where
    // a tap is most likely to land. Wait for an idle moment instead.
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    let idle: number | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    if (w.requestIdleCallback) idle = w.requestIdleCallback(() => loadGlossary(), { timeout: 2500 })
    else timer = setTimeout(() => loadGlossary(), 1200)
    return () => {
      listeners.delete(fn)
      if (idle !== undefined && w.cancelIdleCallback) w.cancelIdleCallback(idle)
      if (timer) clearTimeout(timer)
    }
  }, [])
  return ready
}

/* ------------------------------------------------------------------ */
/* Single inline term with a glassmorphic popover                      */
/* ------------------------------------------------------------------ */

interface GlossaryTooltipProps {
  term: GlossaryTerm
  lang: Lang
  children: ReactNode
}

export function GlossaryTooltip({ term, lang, children }: GlossaryTooltipProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const popId = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <span
      ref={wrapRef}
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-describedby={open ? popId : undefined}
        className="cursor-help font-semibold text-gold underline decoration-primary/40 decoration-dotted underline-offset-4 transition-colors hover:decoration-primary"
      >
        {children}
      </button>

      {open ? (
        <span
          id={popId}
          role="tooltip"
          className="animate-modal-panel absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-2xl border border-white/15 bg-popover/95 p-4 text-start shadow-2xl shadow-black/60 backdrop-blur-2xl"
        >
          <span className="mb-1.5 flex items-center gap-2">
            <BookOpen className="size-3.5 text-gold" aria-hidden="true" />
            <span className="text-sm font-bold text-foreground">{term.term[lang]}</span>
          </span>
          <span className="block text-pretty text-[13px] leading-relaxed text-muted-foreground">
            {term.definition[lang]}
          </span>
          {/* The popover gives the one-line gloss; the full entry (لغةً /
              اصطلاحاً / شرعاً) lives in the glossary tab. */}
          <a
            href={`/${lang}/glossary#${glossaryAnchor(term.id)}`}
            className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-gold underline-offset-4 hover:underline"
          >
            {ui.glossaryOpen[lang]}
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-full size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-b border-r border-white/15 bg-popover/95"
          />
        </span>
      ) : null}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Auto-highlighting renderer for a plain localized string             */
/* ------------------------------------------------------------------ */

interface GlossaryTextProps {
  text: string
  lang: Lang
  /** Set false to render plain text without highlighting (e.g. simplified mode) */
  enabled?: boolean
}

export function GlossaryText({ text, lang, enabled = true }: GlossaryTextProps) {
  const ready = useGlossaryLoaded()
  if (!enabled || !ready) return <>{text}</>

  const seen = new Set<string>()
  return (
    <>
      {MATCH!(text).map(({ text: part, term }, i) => {
        // Only highlight the first occurrence of each term to avoid noise.
        if (!term || seen.has(term.id)) return part
        seen.add(term.id)
        return (
          <GlossaryTooltip key={i} term={term} lang={lang}>
            {part}
          </GlossaryTooltip>
        )
      })}
    </>
  )
}

/** Exposed for callers that want the tooltip hint label. */
export function glossaryHint(lang: Lang): string {
  return ui.glossaryHint[lang]
}
