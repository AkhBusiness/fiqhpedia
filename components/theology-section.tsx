"use client"

import { useEffect, useState } from "react"
import { BookOpen, ListChecks, Maximize2, Quote, Sparkles } from "lucide-react"
import { Modal } from "@/components/modal"
import { ArticleReader } from "@/components/article-reader"
import { type Lang, type Localized, type TheologyProof, ui, displayRef } from "@/lib/fiqh-data"
import { theologyProofs } from "@/lib/theology-data"

/**
 * The proofs in the order they are written, split into their chapters.
 * Order matters here more than in a list of rulings: the chapters build on
 * one another, and a reader who meets "the seal of the messages" before
 * "the need for prophethood" is being shown the roof before the wall.
 */
function byChapter(proofs: TheologyProof[]) {
  const out: { id: string; label: Localized | undefined; proofs: TheologyProof[] }[] = []
  for (const p of proofs) {
    const key = p.chapterId ?? ""
    const last = out[out.length - 1]
    if (last && last.id === key) last.proofs.push(p)
    else out.push({ id: key, label: p.chapter, proofs: [p] })
  }
  return out
}

interface TheologySectionProps {
  lang: Lang
}

export function TheologySection({ lang }: TheologySectionProps) {
  const [active, setActive] = useState<TheologyProof | null>(null)
  const [reading, setReading] = useState<TheologyProof | null>(null)

  // Deep link: /#A3 opens that proof's reader directly. Also responds to
  // back/forward, so closing the reader returns the visitor where he was.
  useEffect(() => {
    const sync = () => {
      const key = window.location.hash.replace("#", "").trim().toUpperCase()
      if (!key) {
        setReading(null)
        return
      }
      const match = theologyProofs.find((p) => p.ref === key)
      if (match) setReading(match)
    }
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [])

  function openReader(proof: TheologyProof) {
    setReading(proof)
    // replaceState, not a hash assignment: avoids the browser jumping to an
    // element whose id happens to match, and keeps one history entry.
    window.history.replaceState(null, "", `#${proof.ref}`)
  }

  function closeReader() {
    setReading(null)
    window.history.replaceState(null, "", window.location.pathname)
  }

  return (
    <section aria-label={ui.aqidahSection[lang]}>
      <div className="mb-6">
        <h1 className="text-[27px] font-bold leading-snug text-foreground sm:text-3xl">{ui.aqidahSection[lang]}</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {theologyProofs.length} {ui.proofsCount[lang]}
        </p>
      </div>

      {byChapter(theologyProofs).map((group, gi) => (
      <div key={group.id || gi} className="mb-8 last:mb-0">
      {group.label ? (
        <div className="mb-4 flex items-baseline gap-3 border-b border-white/10 pb-2">
          <h3 className="text-balance text-lg font-bold text-foreground">{group.label[lang]}</h3>
          <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">
            {group.proofs.length} {ui.proofsInChapter[lang]}
          </span>
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {group.proofs.map((proof) => (
          <div
            key={proof.id}
            className={`group flex flex-col rounded-2xl border ${proof.accent.border} bg-white/[0.02] p-5 backdrop-blur-sm transition-all duration-300 ${proof.accent.ring} ${proof.accent.glow}`}
          >
            <div className="mb-3 flex items-center gap-3">
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 ${proof.accent.text}`}
              >
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <span className={`size-2.5 rounded-full ${proof.accent.dot}`} aria-hidden="true" />
            </div>
            <div className="mb-1.5 flex items-center gap-2">
              <span
                className={`rounded-md border ${proof.accent.border} bg-white/[0.04] px-1.5 py-0.5 font-mono text-[13px] font-bold ${proof.accent.text}`}
                title={ui.refHint[lang]}
              >
                {displayRef(proof.ref, lang)}
              </span>
            </div>
            <h3 className="text-balance text-base font-bold leading-snug text-foreground">{proof.title[lang]}</h3>
            <p className="mt-1 flex-1 text-pretty text-sm leading-relaxed text-muted-foreground">
              {proof.tagline[lang]}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActive(proof)}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[13px] font-semibold text-foreground transition-colors hover:border-white/25 hover:bg-white/10"
              >
                {ui.quickView[lang]}
              </button>
              <button
                type="button"
                onClick={() => openReader(proof)}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border ${proof.accent.border} bg-white/[0.03] px-3 py-1.5 text-[13px] font-semibold ${proof.accent.text} transition-opacity hover:opacity-80`}
              >
                <Maximize2 className="size-3.5" aria-hidden="true" />
                {ui.deepDive[lang]}
              </button>
            </div>
          </div>
        ))}
      </div>
      </div>
      ))}

      <Modal
        open={active !== null}
        onClose={() => setActive(null)}
        title={active ? active.title[lang] : ""}
        description={active ? active.tagline[lang] : undefined}
        closeLabel={ui.close[lang]}
        size="max-w-2xl"
      >
        {active ? (
          <div className="flex flex-col gap-6">
            {/* Premises */}
            <div>
              <div className="mb-3 flex items-center gap-2">
                <ListChecks className={`size-4 ${active.accent.text}`} aria-hidden="true" />
                <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">{ui.premises[lang]}</h3>
              </div>
              <ol className="flex list-none flex-col gap-3 p-0">
                {active.premises.map((premise, i) => (
                  <li
                    key={i}
                    className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4"
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[13px] font-bold ${active.accent.text}`}
                    >
                      {i + 1}
                    </span>
                    <p className="text-pretty text-sm leading-relaxed text-foreground/90">{premise[lang]}</p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Quran proof */}
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Quote className={`size-4 ${active.accent.text}`} aria-hidden="true" />
                <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">{ui.quranProof[lang]}</h3>
              </div>
              <blockquote className={`rounded-xl border ${active.accent.border} bg-white/[0.03] p-4`}>
                <p
                  dir="rtl"
                  lang="ar"
                  className="text-balance text-base font-semibold leading-relaxed text-foreground"
                >
                  {active.quran.verse}
                </p>
                <footer className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    {active.quran.ref[lang]}
                  </span>
                  {active.quran.url ? (
                    <a
                      href={active.quran.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="-my-2 inline-flex min-h-11 items-center font-semibold text-gold underline-offset-4 hover:underline"
                    >
                      {ui.readVerse[lang]}
                    </a>
                  ) : null}
                </footer>
              </blockquote>
            </div>

            {/* Conclusion */}
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className={`size-4 ${active.accent.text}`} aria-hidden="true" />
                <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">{ui.conclusion[lang]}</h3>
              </div>
              <p className="text-pretty text-sm leading-relaxed text-foreground/90">{active.conclusion[lang]}</p>
            </div>
          </div>
        ) : null}
      </Modal>

      <ArticleReader proof={reading} lang={lang} onClose={closeReader} />
    </section>
  )
}
