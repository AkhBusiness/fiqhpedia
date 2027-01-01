/**
 * The visitor counter's client side: one small message per page opened, no
 * cookie and nothing kept in the reader's browser. functions/api/hit.js says
 * what is stored. The owner's own browser, where the admin is signed in, does
 * not count itself.
 */
export const ADMIN_TOKEN_KEY = "tibyan-admin-token"

export function count(data: { lang: string; ref?: string; miss?: string }) {
  try {
    if (localStorage.getItem(ADMIN_TOKEN_KEY)) return
    const filter = JSON.parse(localStorage.getItem("fiqh:filter") ?? "null")
    const school = filter?.mode === "single" ? filter.school : undefined
    navigator.sendBeacon?.("/api/hit", JSON.stringify({ ...data, school }))
  } catch {
    /* private browsing: uncounted */
  }
}
