"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { count } from "@/lib/count"

/** Mounted once in the layout; the path changes on every navigation. */
export function VisitCounter({ lang }: { lang: string }) {
  const path = usePathname()
  useEffect(() => {
    const ref = path.match(/\/(?:fiqh|articles|aqidah)\/([FMA]\d+)\/?$/)?.[1]
    count({ lang, ref })
  }, [path, lang])
  return null
}
