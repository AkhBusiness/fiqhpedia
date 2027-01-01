"use client"

import { HelpCircle, Route } from "lucide-react"
import { FaqAccordion } from "@/components/faq-accordion"
import { ProcessSteps } from "@/components/process-steps"
import { type Lang, ui } from "@/lib/fiqh-data"
import { faqs, guides } from "@/lib/learn-data"

interface LearnSectionProps {
  lang: Lang
}

export function LearnSection({ lang }: LearnSectionProps) {
  return (
    <section aria-label={ui.learnSection[lang]} className="flex flex-col gap-10">
      <div>
        <h1 className="text-[27px] font-bold leading-snug text-foreground sm:text-3xl">{ui.learnSection[lang]}</h1>
        <p className="mt-0.5 text-pretty text-sm text-muted-foreground">{ui.learnSectionDesc[lang]}</p>
      </div>

      {/* Practical step-by-step guides */}
      <div>
        <div className="mb-4 flex items-center gap-2">
          <Route className="size-4 text-emerald-800 dark:text-emerald-300" aria-hidden="true" />
          <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">{ui.practicalGuides[lang]}</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {guides.map((guide) => (
            <ProcessSteps key={guide.id} guide={guide} lang={lang} />
          ))}
        </div>
      </div>

      {/* FAQ / misconceptions */}
      <div>
        <div className="mb-4 flex items-center gap-2">
          <HelpCircle className="size-4 text-blue-800 dark:text-blue-300" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">{ui.faqTitle[lang]}</h3>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{ui.faqSubtitle[lang]}</p>
          </div>
        </div>
        <FaqAccordion faqs={faqs} lang={lang} />
      </div>
    </section>
  )
}
