import { Effect, Schema } from "effect"
import { HttpRouter, type HttpServerRequest, HttpServerResponse } from "effect/http"
import { SiteAuth } from "./Auth.ts"
import { ShopifyAdmin } from "./ShopifyAdmin.ts"

// Newsletter subscribers for admins: everyone Shopify has as subscribed to
// email marketing (the footer signup, plus anyone who opted in at checkout),
// listed at /admin/subscribers and downloadable as CSV. Shopify is the list;
// nothing is copied here.

const noStore = { "cache-control": "no-store" }

const Page = Schema.Struct({
  customers: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({
      email: Schema.NullOr(Schema.String),
      firstName: Schema.NullOr(Schema.String),
      lastName: Schema.NullOr(Schema.String),
      emailMarketingConsent: Schema.NullOr(Schema.Struct({
        consentUpdatedAt: Schema.NullOr(Schema.String),
        marketingOptInLevel: Schema.NullOr(Schema.String)
      }))
    })),
    pageInfo: Schema.Struct({
      hasNextPage: Schema.Boolean,
      endCursor: Schema.NullOr(Schema.String)
    })
  })
})

const query = `query Subscribers($after: String) {
  customers(first: 250, after: $after, sortKey: CREATED_AT, reverse: true,
    query: "email_marketing_state:SUBSCRIBED") {
    nodes {
      email firstName lastName
      emailMarketingConsent { consentUpdatedAt marketingOptInLevel }
    }
    pageInfo { hasNextPage endCursor }
  }
}`

interface Subscriber {
  readonly email: string
  readonly name: string
  readonly subscribedAt: string | null
}

// A CSV field: quoted, quotes doubled, and a leading formula character
// neutralized so a spreadsheet won't run it.
const csvField = (value: string) =>
  `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replaceAll("\"", "\"\"")}"`

export const AdminSubscriberRoutes = HttpRouter.use((router) =>
  Effect.gen(function*() {
    const { currentAdmin } = yield* SiteAuth
    const admin = yield* ShopifyAdmin

    // Every page of subscribers (up to 10,000).
    const subscribers = Effect.gen(function*() {
      const all: Array<Subscriber> = []
      let after: string | null = null
      for (let page = 0; page < 40; page++) {
        const { customers }: typeof Page.Type = yield* admin.query(query, { after }, Page)
        for (const c of customers.nodes) {
          if (c.email === null) continue
          all.push({
            email: c.email,
            name: [c.firstName, c.lastName].filter(Boolean).join(" "),
            subscribedAt: c.emailMarketingConsent?.consentUpdatedAt ?? null
          })
        }
        if (!customers.pageInfo.hasNextPage) break
        after = customers.pageInfo.endCursor
      }
      return all
    })

    const forAdmins = (
      request: HttpServerRequest.HttpServerRequest,
      respond: (list: ReadonlyArray<Subscriber>) => HttpServerResponse.HttpServerResponse
    ) =>
      Effect.gen(function*() {
        if ((yield* currentAdmin(request)) === null) {
          return HttpServerResponse.text("Admins only", { status: 403, headers: noStore })
        }
        return respond(yield* subscribers)
      }).pipe(
        Effect.catch((error) =>
          Effect.logError("Subscriber list failed", error).pipe(
            Effect.as(
              HttpServerResponse.text("Shopify didn't answer. Try again shortly.", {
                status: 503,
                headers: noStore
              })
            )
          )
        )
      )

    yield* router.add("GET", "/api/admin/subscribers", (request) =>
      forAdmins(request, (list) => HttpServerResponse.jsonUnsafe(list, { headers: noStore })))

    yield* router.add("GET", "/api/admin/subscribers.csv", (request) =>
      forAdmins(request, (list) =>
        HttpServerResponse.text(
          [
            "email,name,subscribed_at",
            ...list.map((s) =>
              [s.email, s.name, s.subscribedAt ?? ""].map(csvField).join(",")
            )
          ].join("\r\n") + "\r\n",
          {
            contentType: "text/csv; charset=utf-8",
            headers: {
              ...noStore,
              "content-disposition": `attachment; filename="eaden-subscribers-${
                new Date().toISOString().slice(0, 10)
              }.csv"`
            }
          }
        )))

    yield* router.add("GET", "/admin/subscribers", (request) =>
      currentAdmin(request).pipe(
        Effect.map((user) =>
          user === null
            ? HttpServerResponse.redirect("/account?signin=admin", { status: 303 })
            : HttpServerResponse.text(page, {
              contentType: "text/html; charset=utf-8",
              headers: noStore
            })
        )
      ))
  })
)

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Subscribers · EADÉN admin</title>
<style>
  :root { --line: #e4e4e4; --muted: #707070; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 Helvetica, Arial, sans-serif; color: #111; }
  header { display: flex; align-items: center; gap: 24px; padding: 14px 20px; border-bottom: 1px solid var(--line); }
  header h1 { margin: 0; font-size: 13px; letter-spacing: .2em; font-weight: 500; white-space: nowrap; }
  header nav { display: flex; gap: 16px; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
  header nav a { color: var(--muted); text-decoration: none; }
  header nav a[aria-current] { color: #111; }
  main { max-width: 960px; margin: 0 auto; padding: 28px 20px; display: grid; gap: 18px; }
  .bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .count { font-size: 28px; }
  .count small { display: block; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
  input { margin-left: auto; font: inherit; padding: 9px 12px; border: 1px solid var(--line); min-width: 240px; }
  .button { font: inherit; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; padding: 11px 18px; background: #111; color: #fff; text-decoration: none; border: 0; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); font-weight: 400; padding: 8px 0; border-bottom: 1px solid var(--line); }
  td { padding: 10px 12px 10px 0; border-bottom: 1px solid var(--line); }
  td.date { color: var(--muted); white-space: nowrap; }
  @media (max-width: 640px) {
    header { flex-wrap: wrap; gap: 10px 24px; }
    header nav { overflow-x: auto; max-width: 100%; }
    .count { flex: 1 0 100%; }
    input { margin-left: 0; flex: 1; min-width: 0; }
    td { word-break: break-all; }
  }
  .empty { color: var(--muted); padding: 20px 0; }
</style>
</head>
<body>
<header>
  <h1>EADÉN · ADMIN</h1>
  <nav><a href="/admin/chats">Chats</a><a href="/admin/analytics">Analytics</a><a href="/admin/subscribers" aria-current="page">Subscribers</a><a href="/account">Account</a></nav>
</header>
<main>
  <div class="bar">
    <div class="count"><span id="count">–</span><small>Newsletter subscribers</small></div>
    <input id="filter" type="search" placeholder="Filter by email or name" aria-label="Filter">
    <a class="button" href="/api/admin/subscribers.csv">Download CSV</a>
  </div>
  <table>
    <thead><tr><th>Email</th><th>Name</th><th>Subscribed</th></tr></thead>
    <tbody id="rows"><tr><td class="empty" colspan="3">Loading…</td></tr></tbody>
  </table>
</main>
<script>
const rows = document.getElementById("rows")
let all = []
const cell = (text, cls) => { const td = document.createElement("td"); if (cls) td.className = cls; td.textContent = text; return td }
function render() {
  const q = document.getElementById("filter").value.trim().toLowerCase()
  const shown = all.filter((s) => !q || s.email.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
  document.getElementById("count").textContent = all.length.toLocaleString()
  if (!shown.length) {
    const tr = document.createElement("tr"); const td = cell(all.length ? "No matches" : "No subscribers yet", "empty"); td.colSpan = 3; tr.append(td)
    rows.replaceChildren(tr); return
  }
  rows.replaceChildren(...shown.map((s) => {
    const tr = document.createElement("tr")
    tr.append(cell(s.email), cell(s.name || "—"), cell(s.subscribedAt ? new Date(s.subscribedAt).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" }) : "—", "date"))
    return tr
  }))
}
document.getElementById("filter").oninput = render
fetch("/api/admin/subscribers").then(async (r) => {
  if (!r.ok) { rows.replaceChildren(); const tr = document.createElement("tr"); const td = cell(await r.text(), "empty"); td.colSpan = 3; tr.append(td); rows.append(tr); return }
  all = await r.json(); render()
})
</script>
</body>
</html>`
