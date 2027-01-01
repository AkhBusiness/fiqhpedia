"use client"

import { useEffect } from "react"
import { X } from "lucide-react"
import { ArticleView } from "@/components/article-view"
import { IssueCard } from "@/components/issue-card"
import { type FullArticle, type FullIssue, type RawIssue, toIssue } from "@/lib/fiqh-data"
import { type Item, type Kind, type Lang, LANG_LABEL } from "@/components/admin/model"

/** The item as a visitor will see it, drawn by the site's own components. */
export function Preview({ kind, item, lang, onClose }: { kind: Kind; item: Item; lang: Lang; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    const was = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = was
    }
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label="معاينة" className="fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="dark sticky top-0 z-30 flex items-center justify-between gap-3 bg-[#061f1c] px-4 py-2 text-foreground">
        <p className="text-base font-semibold">معاينة · {LANG_LABEL[lang]}</p>
        <button type="button" autoFocus onClick={onClose} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-[15px] font-semibold">
          <X className="size-4.5" aria-hidden="true" />
          ارجع للتعديل
        </button>
      </div>
      {/* Looked at, not used: a link followed from here would leave the editor. */}
      <div dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} inert className="pb-10">
        {kind === "issues" ? (
          <IssueCard issue={toIssue({ ...item, number: item.seq } as unknown as RawIssue) as FullIssue} lang={lang} bookmarked={false} onToggleBookmark={() => {}} />
        ) : (
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            <ArticleView article={item as unknown as FullArticle} lang={lang} />
          </div>
        )}
      </div>
    </div>
  )
}
