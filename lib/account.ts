import type { SchoolFilter } from "@/components/school-selector-modal"
import type { Lang } from "@/lib/fiqh-data"

export interface Prefs {
  theme?: "light" | "dark"
  lang?: Lang
  filter?: SchoolFilter
}
export interface User {
  name: string
  created: string
  prefs: Prefs
  saves: string[]
  unread: number
  /** Somebody asked for a new password for this account. */
  reset: boolean
}
export type NoteKind = "question" | "message" | "report"
export interface Note {
  id: number
  kind: NoteKind
  ref: string | null
  text: string
  lang: Lang
  sent: string
  reply: string | null
  refs: string[]
  replied: string | null
  seen: boolean
  closed: boolean
}

/** The owner's user name, written exactly so. He enters with everyone else and lands in the admin. */
export const ADMIN_NAME = "Admin"
export const MIN_PASSWORD = 8
export const goodName = (n: string) => /^[\p{L}\p{M}\p{N}_.-]{3,20}$/u.test(n.normalize("NFKC"))

/** Marks a browser that has signed in, so that everyone else's pages ask the server nothing. */
export const USER_MARK = "tibyan-user"

export class ApiError extends Error {}

/** An error is the server's own word for it ("wrong", "taken"…), or "server" when none came. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(path, { method, cache: "no-store", body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError("offline")
  }
  const d = await r.json().catch(() => null)
  if (!r.ok || !d) throw new ApiError(d?.error ?? "server")
  return d
}

/**
 * The password never leaves the browser: what is sent is this, slow to make on
 * purpose, so that even someone holding the database would need years to guess.
 */
export async function keyOf(name: string, password: string): Promise<string> {
  const te = new TextEncoder()
  const raw = await crypto.subtle.importKey("raw", te.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"])
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", iterations: 400_000, salt: te.encode(`tibyan:${name.normalize("NFKC").toLowerCase()}`) },
    raw,
    256,
  )
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("")
}
