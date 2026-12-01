// Tells the server about every page the browser shows, for the admin
// analytics: the first load, and each in-app navigation (the router uses
// `history.pushState`/`replaceState`). Only the path and, on the first page,
// where the visitor came from. No cookies.

export const trackPageViews = () => {
  let last: string | null = null
  const send = (referrer: string | null) => {
    const path = window.location.pathname
    if (path === last || path.startsWith("/admin")) return
    last = path
    const body = JSON.stringify({ path, referrer })
    if (!navigator.sendBeacon?.("/api/collect", body)) {
      void fetch("/api/collect", { method: "POST", body, keepalive: true }).catch(() => {})
    }
  }
  for (const method of ["pushState", "replaceState"] as const) {
    const original = history[method].bind(history)
    history[method] = (...args: Parameters<History["pushState"]>) => {
      original(...args)
      send(null)
    }
  }
  window.addEventListener("popstate", () => send(null))
  send(document.referrer || null)
}
