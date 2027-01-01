"use client"

import Link from "next/link"
import { Bookmark, BookMarked } from "lucide-react"
import { type Issue, type Lang, displayRef, ui } from "@/lib/fiqh-data"
import { useIsRecent } from "@/lib/use-is-recent"
import { entryPath } from "@/lib/site"

interface IssueRowProps {
  issue: Issue
  lang: Lang
  bookmarked: boolean
  onToggleBookmark: (id: string) => void
}

/**
 * One line of the index: title, summary, chapter, and the way to the entry.
 *
 * The list used to draw the full card for every issue — four rulings each,
 * sixty-one cards on one page — so the page the site exists for was its
 * slowest. The index now says what each issue asks; the page for it says
 * what each school answers. One tap between them, and both load fast.
 */
export function IssueRow({ issue, lang, bookmarked, onToggleBookmark }: IssueRowProps) {
  const { fresh, revised } = useIsRecent(issue.ref, issue.addedAt, issue.revisedAt)

  return (
    <li
      id={issue.ref}
      className="scroll-mt-4 flex items-stretch gap-2 rounded-2xl bg-card transition-colors hover:bg-accent"
    >
      <Link
        href={entryPath(lang, issue.ref)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-4 py-3.5 outline-none focus-visible:ring-2 focus-visible:ring-white/20"
      >
        <span className="min-w-0 flex-1">
          <span className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-gold">
              <span title={ui.refHint[lang]}>{displayRef(issue.ref, lang)}</span>
              {issue.chapter ? ` · ${issue.chapter[lang]}` : null}
            </span>
            {fresh ? (
              <span className="rounded-md bg-emerald-700 px-2 py-0.5 text-[13px] font-bold text-white dark:bg-emerald-500 dark:text-emerald-950">
                {ui.newTag[lang]}
              </span>
            ) : revised ? (
              <span
                title={issue.revisionNote?.[lang] ?? ui.revisedTagTitle[lang]}
                className="rounded-md bg-amber-700 px-2 py-0.5 text-[13px] font-bold text-white dark:bg-amber-400 dark:text-amber-950"
              >
                {ui.revisedTag[lang]}
              </span>
            ) : null}
          </span>
          <span className="block text-balance text-[17px] font-bold leading-normal text-foreground">
            {issue.title[lang]}
          </span>
          <span className="mt-1 line-clamp-2 block text-pretty text-[15px] leading-relaxed text-muted-foreground">
            {issue.summary[lang]}
          </span>
        </span>
      </Link>
      <button
        type="button"
        onClick={() => onToggleBookmark(issue.id)}
        aria-pressed={bookmarked}
        aria-label={bookmarked ? ui.bookmarked[lang] : ui.bookmark[lang]}
        title={bookmarked ? ui.bookmarked[lang] : ui.bookmark[lang]}
        className={`me-2 my-2 flex size-11 shrink-0 items-center justify-center self-center rounded-full transition-colors ${
          bookmarked
            ? "text-gold"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        {bookmarked ? (
          <BookMarked className="size-4.5" aria-hidden="true" />
        ) : (
          <Bookmark className="size-4.5" aria-hidden="true" />
        )}
      </button>
    </li>
  )
}
