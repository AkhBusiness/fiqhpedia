"use client"

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react"

export type Badge = "new" | "revised" | "none"
export type NumberKey = "visitors" | "views" | "map" | "reads"
export interface SiteState {
  hidden: string[]
  shown: string[]
  badges: Record<string, Badge>
  numbers: NumberKey[]
}
export const NO_STATE: SiteState = { hidden: [], shown: [], badges: {}, numbers: [] }

const Ctx = createContext<SiteState & { off: Set<string> }>({ ...NO_STATE, off: new Set() })
/** What the owner switched on the live site: hidden issues (`off`), labels, and the numbers shown. */
export const useSite = () => useContext(Ctx)

export function SiteStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(NO_STATE)
  useEffect(() => {
    fetch("/api/site")
      .then((r) => (r.ok ? r.json() : NO_STATE))
      .then(setState)
      .catch(() => {
        /* offline: the site as it was built */
      })
  }, [])
  const value = useMemo(() => ({ ...state, off: new Set(state.hidden) }), [state])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
