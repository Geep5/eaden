import { Config, Context, Effect, Layer, Schedule, Schema } from "effect"
import { HttpRouter, type HttpServerRequest, HttpServerResponse } from "effect/http"
import geoip from "geoip-lite"
import { createHash, randomBytes } from "node:crypto"
import { SiteAuth } from "./Auth.ts"
import { ShopifyAdmin } from "./ShopifyAdmin.ts"
import { SiteDatabase } from "./SiteDatabase.ts"

// First-party analytics for /admin/analytics. The browser reports each page
// it shows (`/api/collect`); the server records checkout starts itself.
// Nothing identifies a person: no cookies, no stored IP. A visitor is a
// hash of IP + browser + day with a salt that changes daily and lives only
// in memory, so the same person can't be followed across days. Location is
// the city an offline IP database (geoip-lite) places the IP in.

export type EventKind = "view" | "checkout"

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|node-fetch|go-http/i

const schema = `
CREATE TABLE IF NOT EXISTS analytics_event (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  kind TEXT NOT NULL,
  path TEXT NOT NULL,
  visitor TEXT NOT NULL,
  country TEXT,
  region TEXT,
  city TEXT,
  lat REAL,
  lng REAL,
  referrer TEXT,
  mobile INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS analytics_event_ts ON analytics_event (ts);
`

const clientIp = (request: HttpServerRequest.HttpServerRequest) =>
  request.headers["fly-client-ip"] ??
    request.headers["x-forwarded-for"]?.split(",")[0]?.trim() ?? ""

const OrdersData = Schema.Struct({
  orders: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({
      customer: Schema.NullOr(Schema.Struct({
        id: Schema.String,
        numberOfOrders: Schema.String
      }))
    }))
  })
})

export class Analytics extends Context.Service<Analytics, {
  record(
    request: HttpServerRequest.HttpServerRequest,
    kind: EventKind,
    path: string,
    referrer: string | null
  ): Effect.Effect<void>
}>()("eaden/Analytics") {
  static readonly layer = Layer.effect(
    Analytics,
    Effect.gen(function*() {
      const db = yield* SiteDatabase
      db.exec(schema)
      const insert = db.prepare(`INSERT INTO analytics_event
        (ts, kind, path, visitor, country, region, city, lat, lng, referrer, mobile)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      const purge = db.prepare("DELETE FROM analytics_event WHERE ts < ?")
      yield* Effect.sync(() => purge.run(Date.now() - 400 * 86_400_000)).pipe(
        Effect.repeat(Schedule.spaced("6 hours")),
        Effect.forkScoped
      )

      let salt = { day: "", value: "" }
      const visitorOf = (ip: string, agent: string) => {
        const day = new Date().toISOString().slice(0, 10)
        if (salt.day !== day) salt = { day, value: randomBytes(16).toString("hex") }
        return createHash("sha256").update(`${salt.value}|${ip}|${agent}`).digest(
          "base64url"
        ).slice(0, 22)
      }

      return Analytics.of({
        record: (request, kind, path, referrer) =>
          Effect.sync(() => {
            const agent = request.headers["user-agent"] ?? ""
            if (agent === "" || BOTS.test(agent)) return
            const ip = clientIp(request)
            const geo = ip === "" ? null : geoip.lookup(ip)
            const referrerHost = (() => {
              try {
                const host = referrer === null || referrer === ""
                  ? null
                  : new URL(referrer).hostname.replace(/^www\./, "")
                return host === null || host.endsWith("eadenwellness.com") ||
                    host.endsWith("eaden.fly.dev")
                  ? null
                  : host
              } catch {
                return null
              }
            })()
            insert.run(
              Date.now(),
              kind,
              path.slice(0, 200),
              visitorOf(ip, agent),
              geo?.country || null,
              geo?.region || null,
              geo?.city || null,
              geo?.ll[0] ?? null,
              geo?.ll[1] ?? null,
              referrerHost,
              /Mobi|Android|iPhone|iPad/.test(agent) ? 1 : 0
            )
          })
      })
    })
  )
}

// Routes -----------------------------------------------------------------

const noStore = { "cache-control": "no-store" }

const CollectBody = Schema.Struct({
  path: Schema.String,
  referrer: Schema.optional(Schema.NullOr(Schema.String))
})

export const AnalyticsRoutes = HttpRouter.use((router) =>
  Effect.gen(function*() {
    const analytics = yield* Analytics
    const { currentAdmin } = yield* SiteAuth
    const admin = yield* ShopifyAdmin
    const db = yield* SiteDatabase
    const mapsKey = yield* Config.String("GOOGLE_MAPS_KEY").pipe(
      Config.withDefault("")
    )

    yield* router.add("POST", "/api/collect", (request) =>
      request.text.pipe(
        Effect.flatMap((text) =>
          Schema.decodeUnknownEffect(Schema.fromJsonString(CollectBody))(text)
        ),
        Effect.flatMap(({ path, referrer }) =>
          path.startsWith("/") && !path.startsWith("/admin")
            ? analytics.record(request, "view", path, referrer ?? null)
            : Effect.void
        ),
        Effect.ignore,
        Effect.as(HttpServerResponse.empty({ status: 204 }))
      ))

    const totals = db.prepare(
      "SELECT COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors FROM analytics_event WHERE kind = 'view' AND ts >= ?"
    )
    const byDay = db.prepare(`SELECT date(ts / 1000, 'unixepoch') AS day,
        COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors
      FROM analytics_event WHERE kind = 'view' AND ts >= ? GROUP BY day ORDER BY day`)
    const pages = db.prepare(`SELECT path, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors
      FROM analytics_event WHERE kind = 'view' AND ts >= ? GROUP BY path ORDER BY views DESC LIMIT 25`)
    const landing = db.prepare(`SELECT path, COUNT(*) AS visits FROM (
        SELECT visitor, path, MIN(ts) FROM analytics_event
        WHERE kind = 'view' AND ts >= ? GROUP BY visitor)
      GROUP BY path ORDER BY visits DESC LIMIT 10`)
    const places = db.prepare(`SELECT city, region, country, AVG(lat) AS lat, AVG(lng) AS lng,
        COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors
      FROM analytics_event WHERE kind = 'view' AND ts >= ? AND lat IS NOT NULL
      GROUP BY country, region, city ORDER BY views DESC LIMIT 300`)
    const countries = db.prepare(`SELECT country, COUNT(DISTINCT visitor) AS visitors
      FROM analytics_event WHERE kind = 'view' AND ts >= ? AND country IS NOT NULL
      GROUP BY country ORDER BY visitors DESC LIMIT 15`)
    const referrers = db.prepare(`SELECT referrer, COUNT(DISTINCT visitor) AS visitors
      FROM analytics_event WHERE ts >= ? AND referrer IS NOT NULL
      GROUP BY referrer ORDER BY visitors DESC LIMIT 10`)
    const devices = db.prepare(`SELECT mobile, COUNT(DISTINCT visitor) AS visitors
      FROM analytics_event WHERE kind = 'view' AND ts >= ? GROUP BY mobile`)
    const recent = db.prepare(`SELECT ts, path, city, region, country FROM analytics_event
      WHERE kind = 'view' AND ts >= ? ORDER BY ts DESC LIMIT 40`)
    // Visitors who reached each step: anyone, the shop or a product page,
    // a product page, checkout.
    const funnel = db.prepare(`SELECT
        COUNT(DISTINCT visitor) AS visited,
        COUNT(DISTINCT CASE WHEN kind = 'view' AND (path = '/shop' OR path LIKE '/shop/%' OR path LIKE '/products/%') THEN visitor END) AS browsed,
        COUNT(DISTINCT CASE WHEN kind = 'view' AND path LIKE '/products/%' THEN visitor END) AS product,
        COUNT(DISTINCT CASE WHEN kind = 'checkout' THEN visitor END) AS checkout
      FROM analytics_event WHERE ts >= ?`)

    // Orders and repeat customers come from Shopify itself.
    const shopifyOrders = (since: number) =>
      admin.query(
        `query RecentOrders($query: String!) {
          orders(first: 250, query: $query) { nodes { customer { id numberOfOrders } } }
        }`,
        { query: `created_at:>=${new Date(since).toISOString().slice(0, 10)}` },
        OrdersData
      ).pipe(
        Effect.map(({ orders }) => {
          const customers = new Map<string, number>()
          for (const order of orders.nodes) {
            if (order.customer !== null) {
              customers.set(order.customer.id, Number(order.customer.numberOfOrders))
            }
          }
          return {
            orders: orders.nodes.length,
            customers: customers.size,
            repeat: [...customers.values()].filter((count) => count > 1).length
          }
        }),
        Effect.catch((error) =>
          Effect.logWarning("Analytics: Shopify orders unavailable", error).pipe(
            Effect.as(null)
          )
        )
      )

    yield* router.add("GET", "/api/admin/analytics", (request) =>
      Effect.gen(function*() {
        if ((yield* currentAdmin(request)) === null) {
          return HttpServerResponse.text("Admins only", { status: 403, headers: noStore })
        }
        const days = Math.min(
          365,
          Math.max(1, Number(new URL(request.url, "http://x").searchParams.get("days")) || 7)
        )
        const since = Date.now() - days * 86_400_000
        const shop = yield* shopifyOrders(since)
        return HttpServerResponse.jsonUnsafe({
          days,
          totals: totals.get(since),
          byDay: byDay.all(since),
          pages: pages.all(since),
          landing: landing.all(since),
          places: places.all(since),
          countries: countries.all(since),
          referrers: referrers.all(since),
          devices: devices.all(since),
          recent: recent.all(since),
          funnel: { ...funnel.get(since), shop }
        }, { headers: noStore })
      }))

    // Cohorts: people grouped by the period they first appeared, and how
    // many came back in each later period. Accounts come back by signing in
    // (Better Auth sessions); customers by ordering again (Shopify).
    // Anonymous visitors can't be followed: their id resets daily.
    const periodsFor = { day: 14, week: 12, month: 12 } as const
    type Grain = keyof typeof periodsFor
    const bucket = (grain: Grain, iso: string) => {
      const d = new Date(iso)
      if (grain === "day") return d.toISOString().slice(0, 10)
      if (grain === "month") return d.toISOString().slice(0, 7)
      const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
      return monday.toISOString().slice(0, 10)
    }
    const offset = (grain: Grain, from: string, to: string) =>
      grain === "month"
        ? (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
          Number(to.slice(5, 7)) - Number(from.slice(5, 7))
        : Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000 / (grain === "week" ? 7 : 1))
    const windowStart = (grain: Grain) => {
      const d = new Date()
      if (grain === "month") return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 11, 1)
      return Date.parse(bucket(grain, d.toISOString())) -
        (periodsFor[grain] - 1) * (grain === "week" ? 7 : 1) * 86_400_000
    }
    // First appearance and later activity per person -> cohort rows.
    const cohortRows = (
      grain: Grain,
      events: ReadonlyArray<{ readonly who: string; readonly at: string; readonly first: boolean }>
    ) => {
      const starts = new Map<string, string>()
      for (const e of events) {
        if (!e.first) continue
        const period = bucket(grain, e.at)
        const known = starts.get(e.who)
        if (known === undefined || period < known) starts.set(e.who, period)
      }
      const cohorts = new Map<string, { size: number; back: Array<Set<string>> }>()
      for (const period of starts.values()) {
        const c = cohorts.get(period) ?? { size: 0, back: [] }
        c.size++
        cohorts.set(period, c)
      }
      for (const e of events) {
        const start = starts.get(e.who)
        const c = start === undefined ? undefined : cohorts.get(start)
        if (start === undefined || c === undefined) continue
        const n = offset(grain, start, bucket(grain, e.at))
        if (n >= 1) (c.back[n] ??= new Set()).add(e.who)
      }
      return [...cohorts.entries()].sort(([a], [b]) => b.localeCompare(a)).map((
        [cohort, c]
      ) => ({
        cohort,
        size: c.size,
        returned: Array.from(
          { length: periodsFor[grain] },
          (_, i) => (i === 0 ? c.size : c.back[i]?.size ?? 0)
        )
      }))
    }
    const accountEvents = db.prepare(`
      SELECT id AS who, createdAt AS at, 1 AS first FROM user WHERE createdAt >= ?
      UNION ALL SELECT userId, createdAt, 0 FROM session WHERE createdAt >= ?
      UNION ALL SELECT userId, updatedAt, 0 FROM session WHERE updatedAt >= ?`)

    yield* router.add("GET", "/api/admin/cohorts", (request) =>
      Effect.gen(function*() {
        if ((yield* currentAdmin(request)) === null) {
          return HttpServerResponse.text("Admins only", { status: 403, headers: noStore })
        }
        const asked = new URL(request.url, "http://x").searchParams.get("grain")
        const grain: Grain = asked === "day" || asked === "month" ? asked : "week"
        const since = new Date(windowStart(grain)).toISOString()
        const accounts = (accountEvents.all(since, since, since) as Array<
          { who: string; at: string; first: number }
        >).map((e) => ({ who: e.who, at: e.at, first: e.first === 1 }))
        const orders = yield* admin.query(
          `query CohortOrders($query: String!) {
            orders(first: 250, sortKey: CREATED_AT, query: $query) {
              nodes { createdAt customer { id } }
            }
          }`,
          { query: `created_at:>=${since.slice(0, 10)}` },
          Schema.Struct({
            orders: Schema.Struct({
              nodes: Schema.Array(Schema.Struct({
                createdAt: Schema.String,
                customer: Schema.NullOr(Schema.Struct({ id: Schema.String }))
              }))
            })
          })
        ).pipe(
          Effect.map(({ orders }) =>
            orders.nodes.flatMap((o) =>
              o.customer === null ? [] : [{ who: o.customer.id, at: o.createdAt, first: true }]
            )
          ),
          Effect.catch((error) =>
            Effect.logWarning("Cohorts: Shopify orders unavailable", error).pipe(Effect.as(null))
          )
        )
        return HttpServerResponse.jsonUnsafe({
          grain,
          periods: periodsFor[grain],
          accounts: cohortRows(grain, accounts),
          customers: orders === null ? null : cohortRows(grain, orders)
        }, { headers: noStore })
      }))

    yield* router.add("GET", "/admin/analytics", (request) =>
      currentAdmin(request).pipe(
        Effect.map((user) =>
          user === null
            ? HttpServerResponse.redirect("/account?signin=admin", { status: 303 })
            : HttpServerResponse.text(page(mapsKey), {
              contentType: "text/html; charset=utf-8",
              headers: noStore
            })
        )
      ))
  })
)

const page = (mapsKey: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Analytics · EADÉN admin</title>
<style>
  :root { --line: #e4e4e4; --muted: #707070; --soft: #f5f5f5; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 Helvetica, Arial, sans-serif; color: #111; }
  header { display: flex; align-items: center; gap: 24px; padding: 14px 20px; border-bottom: 1px solid var(--line); position: sticky; top: 0; background: #fff; z-index: 2; }
  header h1 { margin: 0; font-size: 13px; letter-spacing: .2em; font-weight: 500; }
  header nav { display: flex; gap: 16px; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
  header nav a { color: var(--muted); text-decoration: none; }
  header nav a[aria-current] { color: #111; }
  header select { margin-left: auto; font: inherit; padding: 6px 8px; border: 1px solid var(--line); background: #fff; }
  main { padding: 20px; display: grid; gap: 20px; max-width: 1280px; margin: 0 auto; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: var(--line); border: 1px solid var(--line); }
  .kpi { background: #fff; padding: 16px 18px; }
  .kpi .label { font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
  .kpi .value { font-size: 28px; margin-top: 4px; }
  .grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 20px; }
  .card { border: 1px solid var(--line); padding: 18px; min-width: 0; }
  .card h2 { margin: 0 0 14px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); font-weight: 500; }
  #map { height: 420px; background: var(--soft); }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 7px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
  td.n { text-align: right; color: var(--muted); white-space: nowrap; padding-left: 12px; }
  td.path { font-family: ui-monospace, monospace; font-size: 12px; word-break: break-all; }
  .bars { display: flex; align-items: flex-end; gap: 3px; height: 120px; }
  .bars div { flex: 1; background: #111; min-height: 2px; position: relative; }
  .bars div:hover::after { content: attr(data-tip); position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); background: #111; color: #fff; font-size: 11px; padding: 3px 6px; white-space: nowrap; }
  .funnel { display: grid; gap: 8px; }
  .stage { display: grid; grid-template-columns: 170px 1fr 110px; align-items: center; gap: 12px; }
  .stage .name { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; }
  .stage .name small { display: block; text-transform: none; letter-spacing: 0; color: var(--muted); font-size: 11px; }
  .stage .track { display: flex; justify-content: center; }
  .stage .bar { height: 38px; background: #111; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 13px; min-width: 36px; transition: width .4s; }
  .stage:nth-child(n+3) .bar { background: #3a3a3a; }
  .stage:nth-child(n+5) .bar { background: #6d5a3c; }
  .stage .rate { font-size: 12px; color: var(--muted); text-align: right; }
  .empty { color: var(--muted); }
  .cohort-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
  .cohort-head h2 { margin: 0; }
  .grain { display: flex; border: 1px solid var(--line); }
  .grain button { font: inherit; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; padding: 6px 12px; border: 0; background: #fff; color: var(--muted); cursor: pointer; }
  .grain button[aria-pressed="true"] { background: #111; color: #fff; }
  .cohorts { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .cohorts h3 { margin: 0 0 4px; font-size: 13px; font-weight: 500; }
  .cohorts p.note { margin: 0 0 10px; font-size: 12px; color: var(--muted); }
  .cohort-table { overflow-x: auto; }
  .cohort-table table { font-size: 12px; min-width: 100%; }
  .cohort-table th { font-weight: 400; color: var(--muted); text-align: center; padding: 4px 3px; white-space: nowrap; }
  .cohort-table td { text-align: center; padding: 0; border: 1px solid #fff; height: 30px; min-width: 38px; white-space: nowrap; }
  .cohort-table td.label { text-align: left; padding: 0 8px 0 0; color: #111; border: 0; border-bottom: 1px solid var(--line); }
  .cohort-table td.size { color: var(--muted); padding: 0 8px; border: 0; border-bottom: 1px solid var(--line); }
  @media (max-width: 900px) { .cohorts { grid-template-columns: 1fr; } }
  @media (max-width: 900px) { .grid, .kpis { grid-template-columns: 1fr; } .stage { grid-template-columns: 110px 1fr 70px; } }
</style>
</head>
<body>
<header>
  <h1>EADÉN · ADMIN</h1>
  <nav><a href="/admin/chats">Chats</a><a href="/admin/analytics" aria-current="page">Analytics</a><a href="/admin/subscribers">Subscribers</a><a href="/account">Account</a></nav>
  <select id="range" aria-label="Range">
    <option value="1">Last 24 hours</option>
    <option value="7" selected>Last 7 days</option>
    <option value="30">Last 30 days</option>
    <option value="90">Last 90 days</option>
    <option value="365">Last year</option>
  </select>
</header>
<main>
  <section class="kpis">
    <div class="kpi"><div class="label">Visitors</div><div class="value" id="k-visitors">–</div></div>
    <div class="kpi"><div class="label">Page views</div><div class="value" id="k-views">–</div></div>
    <div class="kpi"><div class="label">Checkouts started</div><div class="value" id="k-checkout">–</div></div>
    <div class="kpi"><div class="label">Orders</div><div class="value" id="k-orders">–</div></div>
  </section>
  <section class="card"><h2>Funnel</h2><div class="funnel" id="funnel"></div></section>
  <section class="grid">
    <div class="card"><h2>Where visitors are</h2><div id="map"></div></div>
    <div class="card"><h2>Countries</h2><table id="countries"></table></div>
  </section>
  <section class="card"><h2>Visitors per day</h2><div class="bars" id="days"></div></section>
  <section class="card">
    <div class="cohort-head"><h2>Cohorts</h2>
      <div class="grain" role="group" aria-label="Cohort period">
        <button type="button" data-grain="day">Day</button><button type="button" data-grain="week" aria-pressed="true">Week</button><button type="button" data-grain="month">Month</button>
      </div>
    </div>
    <div class="cohorts">
      <div><h3>Accounts</h3><p class="note">By signup period: share who signed in again in each later period.</p><div class="cohort-table" id="c-accounts"></div></div>
      <div><h3>Customers</h3><p class="note">By first-order period: share who ordered again in each later period.</p><div class="cohort-table" id="c-customers"></div></div>
    </div>
  </section>
  <section class="grid">
    <div class="card"><h2>Top pages</h2><table id="pages"></table></div>
    <div class="card"><h2>Landing pages</h2><table id="landing"></table></div>
  </section>
  <section class="grid">
    <div class="card"><h2>Recent visits</h2><table id="recent"></table></div>
    <div class="card"><h2>Referrers &amp; devices</h2><table id="referrers"></table></div>
  </section>
</main>
<script>
const $ = (id) => document.getElementById(id)
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = String(text); return e }
const fmt = (n) => Number(n || 0).toLocaleString()
const count = (n, word) => fmt(n) + " " + word + (Number(n) === 1 ? "" : "s")
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "–"
const place = (r) => [r.city, r.region, r.country].filter(Boolean).join(", ") || "Unknown"
let map, circles = [], data

function table(id, items, cells) {
  const t = $(id)
  if (!items.length) { t.replaceChildren(el("tr", "", "")); t.rows[0].append(el("td", "empty", "No data yet")); return }
  t.replaceChildren(...items.map((item) => {
    const tr = el("tr")
    for (const [text, cls] of cells(item)) tr.append(el("td", cls || "", text))
    return tr
  }))
}

function funnel(f) {
  const shop = f.shop
  const stages = [
    ["Visited", "Any page", f.visited],
    ["Browsed", "Shop or a product", f.browsed],
    ["Considered", "A product page", f.product],
    ["Checkout", "Started checkout", f.checkout],
    ["Purchased", "Shopify orders", shop ? shop.orders : null],
    ["Repeat", "Customers with 2+ orders", shop ? shop.repeat : null]
  ]
  const top = Math.max(1, f.visited)
  $("funnel").replaceChildren(...stages.map(([name, note, value], i) => {
    const row = el("div", "stage")
    const label = el("div", "name", name); label.append(el("small", "", note))
    const track = el("div", "track")
    const bar = el("div", "bar", value === null ? "n/a" : fmt(value))
    bar.style.width = value === null ? "36px" : Math.max(4, (value / top) * 100) + "%"
    track.append(bar)
    const prev = i === 0 ? null : stages[i - 1][2]
    row.append(label, track, el("div", "rate", i === 0 ? "" : value === null ? "" : pct(value, prev) + " of previous"))
    return row
  }))
}

function drawMap() {
  if (!map || !data) return
  circles.forEach((c) => c.setMap(null))
  const max = Math.max(1, ...data.places.map((p) => p.views))
  circles = data.places.map((p) => {
    const c = new google.maps.Circle({
      map, center: { lat: p.lat, lng: p.lng }, radius: 25000 + 250000 * Math.sqrt(p.views / max),
      strokeWeight: 0, fillColor: "#111", fillOpacity: 0.35
    })
    const info = new google.maps.InfoWindow({ content: place(p) + " · " + p.visitors + " visitors · " + p.views + " views" })
    c.addListener("click", (e) => { info.setPosition(e.latLng); info.open(map) })
    return c
  })
}

window.initMap = () => {
  map = new google.maps.Map($("map"), {
    center: { lat: 30, lng: -30 }, zoom: 2, disableDefaultUI: true, zoomControl: true,
    styles: [{ featureType: "all", elementType: "labels", stylers: [{ visibility: "simplified" }] },
             { featureType: "water", stylers: [{ color: "#e9e9e9" }] },
             { featureType: "landscape", stylers: [{ color: "#f7f7f7" }] },
             { featureType: "road", stylers: [{ visibility: "off" }] },
             { featureType: "poi", stylers: [{ visibility: "off" }] }]
  })
  drawMap()
}

async function load() {
  const response = await fetch("/api/admin/analytics?days=" + $("range").value)
  if (!response.ok) return
  data = await response.json()
  $("k-visitors").textContent = fmt(data.totals.visitors)
  $("k-views").textContent = fmt(data.totals.views)
  $("k-checkout").textContent = fmt(data.funnel.checkout)
  $("k-orders").textContent = data.funnel.shop ? fmt(data.funnel.shop.orders) : "n/a"
  funnel(data.funnel)
  // Every day of the range, empty days included, so one busy day doesn't
  // fill the chart.
  const seen = new Map(data.byDay.map((d) => [d.day, d]))
  const span = Math.max(1, data.days)
  const allDays = Array.from({ length: span }, (_, i) => {
    const day = new Date(Date.now() - (span - 1 - i) * 86400000).toISOString().slice(0, 10)
    return seen.get(day) || { day, visitors: 0, views: 0 }
  })
  const maxDay = Math.max(1, ...allDays.map((d) => d.visitors))
  $("days").replaceChildren(...allDays.map((d) => {
    const bar = el("div"); bar.style.height = Math.max(1, d.visitors / maxDay * 100) + "%"
    bar.style.maxWidth = "48px"
    bar.dataset.tip = d.day + ": " + count(d.visitors, "visitor") + ", " + count(d.views, "view")
    return bar
  }))
  table("pages", data.pages, (p) => [[p.path, "path"], [count(p.visitors, "visitor"), "n"], [count(p.views, "view"), "n"]])
  table("landing", data.landing, (p) => [[p.path, "path"], [count(p.visits, "visit"), "n"]])
  table("countries", data.countries, (c) => [[c.country], [count(c.visitors, "visitor"), "n"]])
  table("recent", data.recent, (r) => [[new Date(r.ts).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }), "n"], [r.path, "path"], [place(r)]])
  const devices = data.devices.map((d) => [d.mobile ? "Phone / tablet" : "Desktop", d.visitors])
  table("referrers", [...data.referrers.map((r) => [r.referrer, r.visitors]), ...devices], ([name, n]) => [[name], [count(n, "visitor"), "n"]])
  drawMap()
}

let grain = "week"
const short = (key) => grain === "month"
  ? new Date(key + "-01T00:00:00Z").toLocaleDateString([], { month: "short", year: "2-digit", timeZone: "UTC" })
  : new Date(key + "T00:00:00Z").toLocaleDateString([], { month: "short", day: "numeric", timeZone: "UTC" })

function cohortTable(id, rows, periods) {
  const box = $(id)
  if (rows === null) { box.replaceChildren(el("p", "empty", "Shopify orders unavailable")); return }
  if (!rows.length) { box.replaceChildren(el("p", "empty", "No one yet in this window")); return }
  const unit = grain === "day" ? "D" : grain === "week" ? "W" : "M"
  const table = el("table")
  const head = el("tr")
  head.append(el("th", "", ""), el("th", "", "People"))
  for (let i = 0; i < periods; i++) head.append(el("th", "", unit + i))
  table.append(head)
  for (const row of rows) {
    const tr = el("tr")
    tr.append(el("td", "label", short(row.cohort)), el("td", "size", row.size))
    const elapsed = grain === "month"
      ? (new Date().getUTCFullYear() - Number(row.cohort.slice(0, 4))) * 12 + new Date().getUTCMonth() + 1 - Number(row.cohort.slice(5, 7))
      : Math.floor((Date.now() - Date.parse(row.cohort + "T00:00:00Z")) / 86400000 / (grain === "week" ? 7 : 1))
    row.returned.forEach((n, i) => {
      const td = el("td")
      if (i > elapsed) { tr.append(td); return }
      const share = row.size ? n / row.size : 0
      td.textContent = i === 0 ? "100%" : Math.round(share * 100) + "%"
      td.title = n + " of " + row.size
      td.style.background = "rgba(17,17,17," + (i === 0 ? 0.85 : Math.max(0.04, share * 0.85)) + ")"
      td.style.color = (i === 0 || share > 0.45) ? "#fff" : "#111"
      tr.append(td)
    })
    table.append(tr)
  }
  box.replaceChildren(table)
}

async function loadCohorts() {
  const response = await fetch("/api/admin/cohorts?grain=" + grain)
  if (!response.ok) return
  const c = await response.json()
  cohortTable("c-accounts", c.accounts, c.periods)
  cohortTable("c-customers", c.customers, c.periods)
}

for (const button of document.querySelectorAll(".grain button")) {
  button.onclick = () => {
    grain = button.dataset.grain
    for (const b of document.querySelectorAll(".grain button")) b.setAttribute("aria-pressed", String(b === button))
    loadCohorts()
  }
}

$("range").onchange = load
load()
loadCohorts()
setInterval(load, 30000)
</script>
${mapsKey === "" ? "" : `<script async src="https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey)}&loading=async&callback=initMap"></script>`}
</body>
</html>`
