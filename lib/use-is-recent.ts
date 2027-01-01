"use client"

import { useEffect, useState } from "react"
import { type Badge, useSite } from "@/components/site-state"
import { isRecentlyAdded, isRecentlyRevised } from "@/lib/fiqh-data"

/**
 * Client-only hook for "new" / "revised" badges.
 *
 * The site is statically exported: the HTML is built once and served for
 * days. isRecentlyAdded / isRecentlyRevised depend on Date.now(), so the
 * result at build time can differ from the result in the visitor's browser
 * → React hydration mismatch (#418).
 *
 * Returns `{ fresh: false, revised: false }` on the server and on the
 * first client render (matching the static HTML), then updates to the
 * real values in a useEffect — after hydration is done.
 */
export function useIsRecent(ref: string, addedAt?: string, revisedAt?: string) {
  const set: Badge | undefined = useSite().badges[ref]
  const [state, setState] = useState({ fresh: false, revised: false })
  useEffect(() => {
    const now = new Date()
    setState({
      fresh: isRecentlyAdded(addedAt, now),
      revised: isRecentlyRevised(revisedAt, addedAt, now),
    })
  }, [addedAt, revisedAt])
  // The owner's choice, when he made one in the admin; otherwise the dates decide.
  return set ? { fresh: set === "new", revised: set === "revised" } : state
}
