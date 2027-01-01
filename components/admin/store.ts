import { type LiveRow, isBaked } from "@/lib/live"
import { type Item, type Kind, KINDS, merge } from "@/components/admin/model"

/** Everything the admin reads and saves goes to the site's own server, by password alone. */

export const SIGNED_OUT = "انتهت جلستك. ادخل من جديد، وتعديلك محفوظ في هذا الجهاز."
export const NO_DB = "ما فيه مكان نحفظ فيه بعد: اربط قاعدة tibyan بالمشروع في Cloudflare باسم DB. تعديلك محفوظ في هذا الجهاز."

/** Something already saved on the server. */
export type Draft = LiveRow

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { ...init, cache: "no-store" })
  } catch {
    throw new Error("تعذّر الاتصال. تأكد من الإنترنت وحاول مرة ثانية.")
  }
  if (res.ok) return res.json()
  throw new Error(
    res.status === 401
      ? SIGNED_OUT
      : res.status === 503
        ? NO_DB
        : res.status === 409
          ? "انحفظ تعديل أحدث على هذه المادة من جهاز ثانٍ. تعديلك هنا محفوظ: حدّث القائمة وافتحها، وندمج الاثنين."
          : res.status === 413
            ? "النصّ أطول من أن يُحفظ."
            : "السيرفر لا يردّ الآن. حاول بعد قليل، وتعديلك محفوظ في هذا الجهاز.",
  )
}

export interface Saved {
  db: boolean
  drafts: Record<string, Draft>
  live: Record<string, Draft>
}

export async function loadSaved(): Promise<Saved> {
  const { db, rows } = await call<{ db: boolean; rows: Draft[] }>("/api/edits")
  const pick = (live: boolean) => Object.fromEntries(rows.filter((r) => r.live === live).map((r) => [r.key, r]))
  return { db, drafts: pick(false), live: pick(true) }
}

export async function saveEdit(edit: { key: string; live: boolean; from: Item | null; data: Item; seen: string | null }): Promise<Draft> {
  const { saved } = await call<{ saved: string }>("/api/edits", { method: "PUT", body: JSON.stringify(edit) })
  const { seen: _, ...row } = edit
  return { ...row, saved }
}

export const dropDraft = (key: string) => call("/api/edits", { method: "DELETE", body: JSON.stringify({ key }) })

/* ------------------------------------------------------------------ */
/* The text this build was made from, copied beside it by build_data.py */
/* ------------------------------------------------------------------ */

const file = <T,>(path: string) => call<T>(`/admin-content/${path}`)
export const builtRefs = async (kind: "issues" | "articles") => (await file<Record<"issues" | "articles", string[]>>("index.json"))[kind]

export async function builtList(kind: Kind): Promise<Item[]> {
  const { file: f, field } = KINDS[kind]
  return (await file<Record<string, Item[]>>(f!.replace("data/content/", "")))[field!]
}

async function builtItem(kind: Kind, key: string): Promise<Item | null> {
  if (!KINDS[kind].dir) return (await builtList(kind)).find((i) => `${kind}-${i.id}` === key) ?? null
  return (await builtRefs(kind as "issues" | "articles")).includes(key) ? file<Item>(`${kind}/${key}.json`) : null
}

/** What a visitor gets now: the built text, with the owner's published edit over it. */
export async function readPublished(kind: Kind, key: string, live?: Draft): Promise<Item | null> {
  const built = await builtItem(kind, key)
  return live && !isBaked(key, live.saved) ? (merge(live.from, live.data, built).value as Item) : built
}
export const readBuilt = (kind: "issues" | "articles", ref: string) => file<Item>(`${kind}/${ref}.json`)
