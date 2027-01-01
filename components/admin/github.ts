import { ADMIN_TOKEN_KEY } from "@/lib/count"

export const REPO = "AkhBusiness/fiqhpedia"
export const MAIN = "main"
/** Unpublished work. Its own branch, so saving a draft never rebuilds the site. */
export const DRAFTS = "drafts"
export const TOKEN_KEY = ADMIN_TOKEN_KEY

/** btoa cannot take Arabic directly; go through UTF-8 bytes. */
function toBase64(text: string): string {
  let bin = ""
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b)
  return btoa(bin)
}

function fromBase64(b64: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)))
}

export class GitHubError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function gh<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`https://api.github.com${path}`, {
      ...init,
      // A list read right after a save must not come from the browser's cache.
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    })
  } catch {
    throw new GitHubError(0, "تعذّر الاتصال بـGitHub. تأكد من الإنترنت وحاول مرة ثانية.")
  }
  if (!res.ok) {
    const s = res.status
    throw new GitHubError(
      s,
      s === 401
        ? "المفتاح مرفوض. تأكد أنه لم تنتهِ مدته."
        : s === 403
          ? "المفتاح لا يملك صلاحية الكتابة (Contents: Read and write)، أو تجاوزت حدّ الطلبات."
          : s === 404
            ? "لم يُعثر على الملف. راجع صلاحية المفتاح على المستودع."
            : s === 409 || s === 422
              ? "نُشر تعديل آخر على هذه المادة بعد أن فتحتها. تعديلك محفوظ: افتحها من القائمة من جديد وندمج الاثنين."
              : `خطأ من GitHub: ${s}`,
    )
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

export interface RepoFile {
  name: string
  sha: string
}

export async function listDir(token: string, dir: string, branch: string): Promise<RepoFile[]> {
  return (await gh<RepoFile[]>(token, `/repos/${REPO}/contents/${dir}?ref=${branch}`)).filter((f) => f.name.endsWith(".json"))
}

/** A JSON file, with its version and whether it ends in a newline, so that saving it changes only what was edited. */
export async function readJson<T>(token: string, path: string, branch: string): Promise<{ data: T; sha: string; nl: boolean }> {
  const f = await gh<{ content: string; sha: string }>(token, `/repos/${REPO}/contents/${path}?ref=${branch}`)
  const text = fromBase64(f.content)
  return { data: JSON.parse(text) as T, sha: f.sha, nl: text.endsWith("\n") }
}

export async function writeJson(
  token: string,
  path: string,
  branch: string,
  data: unknown,
  message: string,
  { sha, nl = true }: { sha?: string; nl?: boolean } = {},
): Promise<string> {
  const res = await gh<{ content: { sha: string } }>(token, `/repos/${REPO}/contents/${path}`, {
    method: "PUT",
    body: JSON.stringify({ message, branch, sha, content: toBase64(JSON.stringify(data, null, 2) + (nl ? "\n" : "")) }),
  })
  return res.content.sha
}

/** Does this key write to the repository? Asked once, at sign-in. */
export async function canWrite(token: string): Promise<boolean> {
  const r = await gh<{ permissions?: { push?: boolean } }>(token, `/repos/${REPO}`)
  return r.permissions?.push === true
}

/* ------------------------------------------------------------------ */
/* Drafts: drafts/<key>.json on the drafts branch                       */
/* ------------------------------------------------------------------ */

export interface Draft {
  key: string
  savedAt: string
  /** The published item the draft was made on; null for a new one. Kept so that later changes to it can be merged. */
  from: Record<string, unknown> | null
  data: Record<string, unknown>
  sha?: string
}

const draftPath = (key: string) => `drafts/${key}.json`
/** Cloudflare builds a preview of every branch push unless the message says not to. */
const quiet = (m: string) => `[CF-Pages-Skip] ${m}`

export async function loadDrafts(token: string): Promise<Record<string, Draft>> {
  let files: RepoFile[]
  try {
    files = await listDir(token, "drafts", DRAFTS)
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return {}
    throw e
  }
  const all = await Promise.all(
    files.map(async (f) => {
      const r = await readJson<Draft>(token, draftPath(f.name.replace(/\.json$/, "")), DRAFTS)
      return { ...r.data, sha: r.sha }
    }),
  )
  return Object.fromEntries(all.map((d) => [d.key, d]))
}

export async function saveDraft(token: string, draft: Draft): Promise<Draft> {
  const { sha, ...body } = draft
  const put = () => writeJson(token, draftPath(draft.key), DRAFTS, body, quiet(`مسودّة ${draft.key}`), { sha })
  try {
    return { ...body, sha: await put() }
  } catch (e) {
    if (!(e instanceof GitHubError) || e.status !== 404) throw e
    // First draft ever: the branch does not exist yet.
    const main = await gh<{ object: { sha: string } }>(token, `/repos/${REPO}/git/ref/heads/${MAIN}`)
    await gh(token, `/repos/${REPO}/git/refs`, {
      method: "POST",
      body: JSON.stringify({ ref: `refs/heads/${DRAFTS}`, sha: main.object.sha }),
    })
    return { ...body, sha: await put() }
  }
}

export async function dropDraft(token: string, draft: Draft): Promise<void> {
  await gh(token, `/repos/${REPO}/contents/${draftPath(draft.key)}`, {
    method: "DELETE",
    body: JSON.stringify({ message: quiet(`أُغلقت مسودّة ${draft.key}`), branch: DRAFTS, sha: draft.sha }),
  })
}
