"use client"

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react"
import { useAppState } from "@/components/app-state"
import { useBookmarks } from "@/hooks/use-bookmarks"
import { ADMIN_NAME, api, ApiError, keyOf, type Prefs, type User, USER_MARK } from "@/lib/account"
import { ADMIN_MARK } from "@/lib/count"

interface Account {
  /** undefined while the server is being asked. */
  user: User | null | undefined
  enter: (name: string, password: string, join: boolean) => Promise<"admin" | "user">
  leave: () => Promise<void>
  /** Drops the local side after the account was deleted. */
  forget: () => void
  markRead: () => void
}
const Ctx = createContext<Account | null>(null)
export const useAccount = () => useContext(Ctx)!

const mark = (key: string, on: boolean) => {
  try {
    if (on) localStorage.setItem(key, "1")
    else localStorage.removeItem(key)
  } catch {
    /* storage blocked: signed in for this page only */
  }
}

/**
 * Who is signed in, and the going back and forth of what the account keeps:
 * saved issues, school, theme. On entering, what was saved on this device is
 * added to what the account holds; after that the account leads.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  const { theme, setTheme, filter, setFilter } = useAppState()
  const { ids, replace } = useBookmarks()
  const [user, setUser] = useState<User | null | undefined>(undefined)
  /** What the server holds, so that only a real change is sent. */
  const held = useRef<{ saves: string; prefs: string } | null>(null)

  const adopt = useCallback(
    (u: User, entering: boolean) => {
      let mine: string[] = []
      try {
        mine = JSON.parse(localStorage.getItem("fiqh:bookmarks") ?? "[]")
      } catch {
        /* nothing saved here */
      }
      const saves = entering ? [...new Set([...u.saves, ...mine])] : u.saves
      held.current = { saves: JSON.stringify(u.saves), prefs: JSON.stringify({ theme: u.prefs.theme, filter: u.prefs.filter }) }
      replace(saves)
      if (u.prefs.theme) setTheme(u.prefs.theme)
      if (u.prefs.filter) setFilter(u.prefs.filter)
      setUser(u)
      mark(USER_MARK, true)
    },
    [replace, setTheme, setFilter],
  )

  useEffect(() => {
    let known = false
    try {
      known = Boolean(localStorage.getItem(USER_MARK))
    } catch {
      /* storage blocked */
    }
    if (!known) return setUser(null)
    api<{ user: User | null }>("/api/account")
      .then(({ user }) => {
        if (user) return adopt(user, false)
        mark(USER_MARK, false)
        setUser(null)
      })
      .catch(() => setUser(null))
  }, [adopt])

  useEffect(() => {
    if (!user || !held.current) return
    const saves = JSON.stringify(ids)
    const prefs = JSON.stringify({ theme, filter } satisfies Prefs)
    const body = { ...(saves !== held.current.saves ? { saves: ids } : {}), ...(prefs !== held.current.prefs ? { prefs: { theme, filter } } : {}) }
    if (!Object.keys(body).length) return
    const id = setTimeout(() => {
      api("/api/account", "PUT", body)
        .then(() => {
          held.current = { saves, prefs }
        })
        .catch(() => {
          /* kept on this device; sent with the next change */
        })
    }, 800)
    return () => clearTimeout(id)
  }, [user, ids, theme, filter])

  const enter = async (name: string, password: string, join: boolean) => {
    if (!join && name.trim().toLowerCase() === ADMIN_NAME.toLowerCase()) {
      if (name.trim() !== ADMIN_NAME) throw new ApiError("wrong")
      await api("/api/login", "POST", { name: ADMIN_NAME, password })
      mark(ADMIN_MARK, true)
      return "admin"
    }
    const n = name.trim()
    const { user } = await api<{ user: User }>("/api/account", "POST", { action: join ? "join" : "enter", name: n, key: await keyOf(n, password) })
    adopt(user, true)
    return "user"
  }
  const forget = () => {
    held.current = null
    mark(USER_MARK, false)
    // On a shared device the next person should not find this one's list.
    replace([])
    setUser(null)
  }
  const leave = async () => {
    await api("/api/account", "POST", { action: "leave" })
    forget()
  }
  return (
    <Ctx.Provider value={{ user, enter, leave, forget, markRead: () => setUser((u) => u && { ...u, unread: Math.max(0, u.unread - 1) }) }}>{children}</Ctx.Provider>
  )
}
