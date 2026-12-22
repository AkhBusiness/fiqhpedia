"use client"

import { useEffect, useState } from "react"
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
export function useIsRecent(addedAt?: string, revisedAt?: string) {
  const [state, setState] = useState({ fresh: false, revised: false })
  useEffect(() => {
    const now = new Date()
    setState({
      fresh: isRecentlyAdded(addedAt, now),
      revised: isRecentlyRevised(revisedAt, addedAt, now),
    })
  }, [addedAt, revisedAt])
  return state
}
