"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Check, ChevronDown, Globe, Moon, Scale, Search, Sun, UserRound } from "lucide-react"
import { useAccount } from "@/components/account-context"
import { BrandMark } from "@/components/brand-mark"
import { Flag } from "@/components/flag"
import { type Lang, langLabels, ui } from "@/lib/fiqh-data"

interface SiteHeaderProps {
  lang: Lang
  onLangChange: (lang: Lang) => void
  theme: "dark" | "light"
  onThemeToggle: () => void
  /** The school view in force, named: «الحنبلي», «كل المذاهب». */
  schoolLabel: string
  /** The same choice in one word, for the phone header. */
  schoolShort: string
  onOpenSchool: () => void
  /** Opens the site-wide search. Distinct from the fiqh tab's own filter. */
  onOpenSearch: () => void
}

export function SiteHeader({
  lang,
  onLangChange,
  theme,
  onThemeToggle,
  schoolLabel,
  schoolShort,
  onOpenSchool,
  onOpenSearch,
}: SiteHeaderProps) {
  const { user } = useAccount()
  const round =
    "flex size-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-foreground transition-colors hover:border-white/40"
  return (
    <header>
      <div className="mx-auto flex max-w-6xl items-center gap-1 px-3 py-3 min-[400px]:gap-1.5 sm:gap-2.5 sm:px-6">
        <Link href={`/${lang}`} className="me-auto flex min-h-11 shrink-0 items-center gap-1.5 sm:gap-3">
          <BrandMark className="size-8 shrink-0 sm:size-11" />
          <span className="whitespace-nowrap text-lg font-bold leading-tight text-white max-[399px]:sr-only sm:text-2xl">{ui.appTitle[lang]}</span>
          <span
            title={ui.betaNote[lang]}
            className="shrink-0 rounded-full border border-primary px-2 py-0.5 text-[13px] font-semibold text-gold max-sm:hidden"
          >
            {ui.betaTag[lang]}
          </span>
        </Link>
        <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground max-xl:hidden">{ui.appSubtitle[lang]}</p>

        <ThemeSwitch lang={lang} theme={theme} onThemeToggle={onThemeToggle} className="max-lg:hidden" />

        {/* Language and school are the two choices every reader makes: both
            show their current value, the language as its code on a phone. */}
        <button
          type="button"
          onClick={onOpenSchool}
          aria-haspopup="dialog"
          aria-label={`${ui.schoolLabel[lang]}: ${schoolLabel}`}
          title={ui.chooseSchool[lang]}
          className="flex h-11 min-w-11 max-w-28 shrink items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 text-foreground transition-colors hover:border-white/40 sm:max-w-56 sm:px-4"
        >
          <Scale className="size-4 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden="true" />
          <span className="truncate text-sm font-semibold max-sm:hidden">{schoolLabel}</span>
          <span className="truncate text-sm font-semibold sm:hidden">{schoolShort}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden="true" />
        </button>

        <LanguageMenu lang={lang} onLangChange={onLangChange} />

        <button type="button" onClick={onThemeToggle} aria-label={`${ui.theme[lang]}: ${theme === "dark" ? ui.themeDark[lang] : ui.themeLight[lang]}`} title={ui.theme[lang]} className={`${round} lg:hidden`}>
          {theme === "dark" ? <Sun className="size-4.5" aria-hidden="true" /> : <Moon className="size-4.5" aria-hidden="true" />}
        </button>

        <button type="button" onClick={onOpenSearch} aria-label={ui.globalSearch[lang]} title={ui.globalSearch[lang]} className={round}>
          <Search className="size-4.5" aria-hidden="true" />
        </button>

        <Link
          href={`/${lang}/account`}
          aria-label={user ? `${ui.accountSection[lang]}: ${user.name}${user.unread ? ` (${user.unread})` : ""}` : ui.accountSection[lang]}
          title={ui.accountSection[lang]}
          className={`relative ${user ? round.replace("bg-white/5 text-foreground", "bg-primary text-primary-foreground") : round}`}
        >
          {user ? (
            <span className="text-base font-bold" aria-hidden="true">{[...user.name][0].toUpperCase()}</span>
          ) : (
            <UserRound className="size-4.5" aria-hidden="true" />
          )}
          {user?.unread ? <span aria-hidden="true" className="absolute -end-0.5 -top-0.5 size-3.5 rounded-full border-2 border-[#0a2f2b] bg-red-400" /> : null}
        </Link>
      </div>
    </header>
  )
}

/** Light and dark, both named. In the header on wide screens, in the footer everywhere. */
export function ThemeSwitch({
  lang,
  theme,
  onThemeToggle,
  className = "",
}: {
  lang: Lang
  theme: "dark" | "light"
  onThemeToggle: () => void
  className?: string
}) {
  const options = [
    { key: "light", label: ui.themeLight[lang], Icon: Sun },
    { key: "dark", label: ui.themeDark[lang], Icon: Moon },
  ] as const
  return (
    <div role="group" aria-label={ui.theme[lang]} className={`flex shrink-0 rounded-full border border-white/15 bg-white/5 ${className}`}>
      {options.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={theme === key}
          onClick={theme === key ? undefined : onThemeToggle}
          className={`flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors ${
            theme === key ? "bg-primary text-primary-foreground" : "text-foreground"
          }`}
        >
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  )
}

/**
 * One control for the language, not five.
 *
 * Five flag-and-code pills took about 260px that could not shrink. On a phone
 * that left the title and the beta tag fighting the school button for what
 * remained, and they drew over each other. A globe is the sign readers
 * already know for "language", so from sm upward the button is a globe and
 * the current language; on a phone, one circle with the language's code.
 */
function LanguageMenu({
  lang,
  onLangChange,
}: {
  lang: Lang
  onLangChange: (lang: Lang) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const current = langLabels.find((l) => l.key === lang)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${ui.language[lang]}: ${current?.label ?? lang}`}
        title={ui.language[lang]}
        className={`flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border bg-white/5 text-foreground transition-colors hover:border-white/40 sm:px-4 ${
          open ? "border-white/40" : "border-white/15"
        }`}
      >
        <Globe className="size-4 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden="true" />
        <span className="text-sm font-semibold max-sm:hidden">{current?.label ?? lang}</span>
        <span className="text-sm font-semibold sm:hidden" aria-hidden="true">{lang === "ar" ? "ع" : lang.toUpperCase()}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={ui.language[lang]}
          /* end-0, not right-0: in Arabic the button sits on the left of the
             header and the menu must open inward from it, not off-screen. */
          className="absolute end-0 top-full z-40 mt-2 w-52 overflow-hidden rounded-2xl border border-white/10 bg-popover p-1.5 text-popover-foreground shadow-xl"
        >
          {langLabels.map((l) => {
            const active = l.key === lang
            if (l.pending) {
              return (
                <div
                  key={l.key}
                  role="menuitemradio"
                  aria-checked={false}
                  aria-disabled="true"
                  className="flex cursor-default items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted-foreground"
                >
                  <span className="opacity-40">
                    <Flag code={l.flagCode} size={18} />
                  </span>
                  <span className="flex-1 opacity-60">{l.label}</span>
                  <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[13px] font-bold text-muted-foreground">
                    {ui.comingSoon[lang]}
                  </span>
                </div>
              )
            }
            return (
              <button
                key={l.key}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                /* Each name in its own language, so a reader looks for the
                   word they can read rather than decoding a two-letter code. */
                lang={l.key}
                onClick={() => {
                  onLangChange(l.key as Lang)
                  setOpen(false)
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-start text-sm transition-colors ${
                  active
                    ? "bg-white/15 font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-white/5 hover:text-white"
                }`}
              >
                <Flag code={l.flagCode} size={18} />
                <span className="flex-1">{l.label}</span>
                {active ? <Check className="size-4 text-gold" aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
