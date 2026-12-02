import { Effect, Schedule, Stream } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { SiteAuth } from "./Auth.ts"
import { ChatLog } from "./ChatLog.ts"

// The admin chat viewer at /admin/chats: every Ask EADÉN conversation,
// newest first, updating live over server-sent events. Only signed-in
// admins (verified email in ADMIN_EMAILS); anyone else is sent to sign in.
// A plain page outside the app router: it's a tool, not part of the store.

const noStore = { "cache-control": "no-store" }

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Chats · EADÉN admin</title>
<style>
  :root { --line: #e4e4e4; --muted: #707070; --flag: #b42318; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 Helvetica, Arial, sans-serif; color: #111; height: 100vh; display: grid; grid-template-rows: auto 1fr; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 14px 20px; border-bottom: 1px solid var(--line); }
  header h1 { margin: 0; font-size: 13px; letter-spacing: .2em; font-weight: 500; }
  header { gap: 24px; justify-content: flex-start; }
  header nav { display: flex; gap: 16px; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
  header nav a { color: var(--muted); text-decoration: none; }
  header nav a[aria-current] { color: #111; }
  #live { margin-left: auto; }
  #live { font-size: 12px; color: var(--muted); display: flex; gap: 6px; align-items: center; }
  #live::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #bbb; }
  #live.on::before { background: #22a35a; }
  main { display: grid; grid-template-columns: minmax(260px, 360px) 1fr; min-height: 0; }
  #list { border-right: 1px solid var(--line); overflow-y: auto; margin: 0; padding: 0; list-style: none; }
  #list li { padding: 12px 20px; border-bottom: 1px solid var(--line); cursor: pointer; }
  #list li:hover, #list li.open { background: #f5f5f5; }
  #list li.fresh { animation: fresh 2s ease-out; }
  @keyframes fresh { from { background: #fff7d6; } }
  .meta { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); }
  .preview { margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .flag { color: #fff; background: var(--flag); font-size: 11px; padding: 1px 6px; border-radius: 3px; text-transform: uppercase; letter-spacing: .05em; }
  #chat { overflow-y: auto; padding: 24px 28px; }
  #chat .empty { color: var(--muted); }
  .msg { max-width: 720px; margin: 0 0 16px; }
  .msg .who { font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); margin-bottom: 4px; }
  .msg .text { white-space: pre-wrap; }
  .msg.user .text { background: #f2f2f2; padding: 10px 12px; display: inline-block; }
  @media (max-width: 720px) {
    main { grid-template-columns: 1fr; grid-template-rows: 40vh 1fr; }
    #list { border-right: 0; border-bottom: 1px solid var(--line); }
  }
</style>
</head>
<body>
<header><h1>EADÉN · ADMIN</h1><nav><a href="/admin/chats" aria-current="page">Chats</a><a href="/admin/analytics">Analytics</a><a href="/admin/subscribers">Subscribers</a><a href="/account">Account</a></nav><span id="live">connecting</span></header>
<main>
  <ul id="list"></ul>
  <section id="chat"><p class="empty">Select a conversation.</p></section>
</main>
<script>
const list = document.getElementById("list")
const chat = document.getElementById("chat")
const live = document.getElementById("live")
const conversations = new Map()
let open = null

const time = (ms) => new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }

function row(c) {
  const li = el("li")
  li.dataset.id = c.id
  if (c.id === open) li.classList.add("open")
  const meta = el("div", "meta")
  meta.append(el("span", "", time(c.lastAt)))
  const right = el("span", "", c.messages + " msgs ")
  if (c.flag) right.append(el("span", "flag", c.flag))
  meta.append(right)
  li.append(meta, el("div", "preview", c.preview || "…"))
  li.onclick = () => show(c.id)
  return li
}

function render(freshId) {
  list.replaceChildren(...[...conversations.values()].sort((a, b) => b.lastAt - a.lastAt).map((c) => {
    const li = row(c)
    if (c.id === freshId) li.classList.add("fresh")
    return li
  }))
}

function line(l) {
  const div = el("div", "msg " + l.role)
  div.append(el("div", "who", (l.role === "user" ? "Visitor" : "EADÉN") + " · " + time(l.createdAt)), el("div", "text", l.content))
  return div
}

async function show(id) {
  open = id
  render()
  const response = await fetch("/api/admin/chats/" + encodeURIComponent(id))
  if (!response.ok) { chat.replaceChildren(el("p", "empty", "Couldn't load this conversation.")); return }
  const lines = await response.json()
  chat.replaceChildren(...lines.map(line))
  chat.scrollTop = chat.scrollHeight
}

async function load() {
  const response = await fetch("/api/admin/chats")
  if (!response.ok) return
  for (const c of await response.json()) conversations.set(c.id, c)
  render()
}

function connect() {
  const events = new EventSource("/api/admin/chats/events")
  events.onopen = () => { live.textContent = "live"; live.classList.add("on") }
  events.onerror = () => { live.textContent = "reconnecting"; live.classList.remove("on") }
  events.onmessage = (message) => {
    const e = JSON.parse(message.data)
    const known = conversations.get(e.conversationId)
    conversations.set(e.conversationId, {
      id: e.conversationId,
      startedAt: known ? known.startedAt : e.line.createdAt,
      lastAt: e.line.createdAt,
      flag: e.flag,
      messages: (known ? known.messages : 0) + 1,
      preview: known && known.preview ? known.preview : (e.line.role === "user" ? e.line.content : "")
    })
    render(e.conversationId)
    if (open === e.conversationId) {
      const atBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 40
      if (chat.querySelector(".empty")) chat.replaceChildren()
      chat.append(line(e.line))
      if (atBottom) chat.scrollTop = chat.scrollHeight
    }
  }
}

load().then(connect)
</script>
</body>
</html>`

export const AdminChatRoutes = HttpRouter.use((router) =>
  Effect.gen(function*() {
    const { currentAdmin } = yield* SiteAuth
    const log = yield* ChatLog

    const forbidden = HttpServerResponse.text("Admins only", {
      status: 403,
      headers: noStore
    })

    yield* router.add("GET", "/admin/chats", (request) =>
      currentAdmin(request).pipe(
        Effect.map((user) =>
          user === null
            ? HttpServerResponse.redirect(
              `/account?${new URLSearchParams({ signin: "admin" })}`,
              { status: 303 }
            )
            : HttpServerResponse.text(page, {
              contentType: "text/html; charset=utf-8",
              headers: noStore
            })
        )
      ))

    yield* router.add("GET", "/api/admin/chats", (request) =>
      currentAdmin(request).pipe(
        Effect.flatMap((user) =>
          user === null
            ? Effect.succeed(forbidden)
            : log.recent.pipe(
              Effect.map((recent) =>
                HttpServerResponse.jsonUnsafe(recent, { headers: noStore })
              )
            )
        )
      ))

    yield* router.add("GET", "/api/admin/chats/events", (request) =>
      currentAdmin(request).pipe(
        Effect.map((user) =>
          user === null
            ? forbidden
            : HttpServerResponse.stream(
              Stream.merge(
                log.events.pipe(
                  Stream.map((event) => `data: ${JSON.stringify(event)}\n\n`)
                ),
                // Keeps the connection open through Fly's idle timeout.
                Stream.fromSchedule(Schedule.spaced("20 seconds")).pipe(
                  Stream.map(() => ": ping\n\n")
                )
              ).pipe(Stream.encodeText),
              {
                contentType: "text/event-stream",
                headers: { ...noStore, "x-accel-buffering": "no" }
              }
            )
        )
      ))

    yield* router.add("GET", "/api/admin/chats/:id", (request) =>
      Effect.gen(function*() {
        if ((yield* currentAdmin(request)) === null) return forbidden
        const { id } = yield* HttpRouter.params
        const transcript = id === undefined ? null : yield* log.transcript(id)
        return transcript === null
          ? HttpServerResponse.text("Not found", { status: 404, headers: noStore })
          : HttpServerResponse.jsonUnsafe(transcript, { headers: noStore })
      }))
  })
)
