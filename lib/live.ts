import { useEffect, useState } from "react"
import baked from "@/data/baked.json"

/** An edit made in the admin and published from there. */
export interface LiveRow {
  key: string
  live: boolean
  saved: string
  from: Record<string, unknown> | null
  data: Record<string, unknown>
}

/** Edits already carried into the repository. This build holds them, and maybe newer text: the saved copy steps aside. */
export const isBaked = (key: string, saved: string) => ((baked as Record<string, string>)[key] ?? "") >= saved

/** The owner's latest text for the entry on screen, when it is newer than the page that was built. */
export function useLive(key: string | null): Record<string, unknown> | null {
  const [got, setGot] = useState<{ key: string; data: Record<string, unknown> } | null>(null)
  useEffect(() => {
    if (!key) return
    let alive = true
    fetch(`/api/live?key=${key}`)
      .then((r) => (r.ok ? r.json() : { rows: [] }))
      .then(({ rows }: { rows: LiveRow[] }) => {
        const row = rows[0]
        if (alive && row && !isBaked(row.key, row.saved)) setGot({ key, data: row.data })
      })
      .catch(() => {
        /* offline: the built text stands */
      })
    return () => {
      alive = false
    }
  }, [key])
  return got && got.key === key ? got.data : null
}
