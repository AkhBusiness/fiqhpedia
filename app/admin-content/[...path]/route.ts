import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

/**
 * The raw content, as files beside the site, for the admin to read. Made by
 * `next build` itself and not by a step before it: Cloudflare runs the build
 * alone, and a copy made by build_data.py never reached it.
 */
export const dynamic = "force-static"
export const dynamicParams = false

const ROOT = join(process.cwd(), "data", "content")
const refs = (kind: string) =>
  readdirSync(join(ROOT, kind))
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))

export function generateStaticParams() {
  return [
    ["index.json"],
    ["core.json"],
    ["quiz.json"],
    ...["issues", "articles"].flatMap((kind) => refs(kind).map((r) => [kind, `${r}.json`])),
  ].map((path) => ({ path }))
}

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  const body = path[0] === "index.json" ? JSON.stringify({ issues: refs("issues"), articles: refs("articles") }) : readFileSync(join(ROOT, ...path), "utf-8")
  return new Response(body, { headers: { "Content-Type": "application/json" } })
}
