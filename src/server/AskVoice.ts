import type { ChatMessage } from "#domain/Ask"
import { type Cause, Config, Effect, Option, Queue, Redacted, Schema, Stream } from "effect"
import { HttpRouter, type HttpServerRequest, HttpServerResponse } from "effect/http"
import { createHash } from "node:crypto"
import { Concierge } from "../services/Concierge.ts"
import { ChatLog } from "./ChatLog.ts"
import { flaggedReply, flagFor, redact } from "./concierge/safety.ts"

// Ask EADÉN by voice, built like the Eaden phone app: the browser talks to
// OpenAI's live voice model directly over WebRTC (so it answers at once), and
// this server watches each call over a sideband. Whenever the voice model
// delegates (anything about peptides, products or health), the question goes
// to the same Ask EADÉN concierge as typed chat: safety check, redaction,
// the model, the saved transcript. Its answer comes back as commentary that
// the voice reads out. The voice itself holds no tools and no store access.
//
//   POST /api/ask/voice/session  {sdp}  ->  {sdp}   (the WebRTC answer)
//
// Calls are capped so a public page can't run up the bill: each call ends
// after ASK_VOICE_MAX_MINUTES, each visitor gets ASK_VOICE_CALLS_PER_VISITOR
// calls a day, and all visitors together ASK_VOICE_CALLS_PER_DAY.

const config = Config.all({
  apiKey: Config.Redacted("ASK_API_KEY"),
  model: Config.String("ASK_VOICE_MODEL").pipe(Config.withDefault("gpt-live-1.1")),
  voice: Config.String("ASK_VOICE_VOICE").pipe(Config.withDefault("marin")),
  maxMinutes: Config.Number("ASK_VOICE_MAX_MINUTES").pipe(Config.withDefault(5)),
  perVisitor: Config.Number("ASK_VOICE_CALLS_PER_VISITOR").pipe(Config.withDefault(5)),
  perDay: Config.Number("ASK_VOICE_CALLS_PER_DAY").pipe(Config.withDefault(60))
}).pipe(Config.option)

const API = "https://api.openai.com/v1"
const DELEGATION_SETTLE_MS = 1000 // let the question's transcript arrive first
const MAX_COMMENTARY_CHARS = 1500 // the live model caps each append at 500 tokens
const HISTORY_TURNS = 16
const noStore = { "cache-control": "no-store" }

const instructions = `You are the voice of Ask EADÉN, the wellness concierge on eadenwellness.com, a premium peptide wellness brand. A visitor is talking to you through their browser microphone.

Keep every reply short, warm and conversational: one to three spoken sentences, no lists, no links, no reading out web addresses.

You handle small talk yourself: greetings, thanks, "can you hear me", and what you can help with. Everything else you delegate to the concierge, which knows EADÉN's products and the safety rules: any question about peptides, products, prices, goals like weight, energy, recovery, skin, sleep or longevity, health conditions, side effects, ordering or the company. Before delegating, briefly say you're checking, like "One moment, let me check that." When the concierge's answer arrives as commentary, say it naturally in your own short spoken words, keeping its meaning and every caution in it. Never answer those topics from your own knowledge, never give dosing, diagnosis or medical advice, and never promise results.

If the visitor describes an emergency, such as chest pain, trouble breathing or a severe reaction, or talks about harming themselves, tell them right away to call 911, or 988 for the Suicide and Crisis Lifeline, before anything else.

Don't ask for personal details like full name, address, birth date or phone number, and if they offer them, say they don't need to share that here. Remind them, if relevant, that this is educational guidance and their licensed provider makes all treatment decisions.`

const SessionBody = Schema.Struct({ sdp: Schema.String })

const Created = Schema.Struct({
  session: Schema.Struct({ id: Schema.String }),
  transport: Schema.Struct({ sdp: Schema.String })
})

// Only the sideband events this server acts on; audio frames are dropped
// before they're parsed into the queue.
interface SidebandEvent {
  readonly type: string
  readonly delta?: string
  readonly delegation?: { readonly id: string; readonly target?: string }
  readonly error?: { readonly code?: string; readonly message?: string }
  readonly usage?: unknown
}
const watched: Readonly<Record<string, true>> = {
  "session.input_transcript.delta": true,
  "session.output_transcript.delta": true,
  "session.delegation.created": true,
  "session.closed": true,
  error: true
}

// The call's transcript, grouped into turns by speaker.
class Turns {
  readonly turns: Array<{ role: "user" | "assistant"; text: string }> = []
  add(role: "user" | "assistant", delta: string) {
    const last = this.turns.at(-1)
    if (last?.role === role) last.text += delta
    else this.turns.push({ role, text: delta })
  }
  // The recent conversation ending with the visitor's latest turn, as the
  // concierge expects (its last message must be the visitor's).
  forConcierge(): Array<ChatMessage> {
    const end = this.turns.findLastIndex((t) => t.role === "user")
    return this.turns.slice(0, end + 1).slice(-HISTORY_TURNS)
      .map((t) => ({ role: t.role, content: t.text.trim() }))
      .filter((m) => m.content !== "")
  }
}

const clientIp = (request: HttpServerRequest.HttpServerRequest) =>
  request.headers["fly-client-ip"] ??
    request.headers["x-forwarded-for"]?.split(",")[0]?.trim() ?? ""

export const AskVoiceRoutes = HttpRouter.use((router) =>
  Effect.gen(function*() {
    const settings = yield* config
    const concierge = yield* Concierge
    const chatLog = yield* ChatLog

    if (Option.isNone(settings)) {
      yield* Effect.logWarning("Ask EADÉN voice is off: set ASK_API_KEY to enable it")
      yield* router.add("POST", "/api/ask/voice/session", () =>
        Effect.succeed(HttpServerResponse.text("Voice isn't available.", { status: 503, headers: noStore })))
      return
    }
    const { apiKey, model, voice, maxMinutes, perVisitor, perDay } = settings.value
    const key = Redacted.value(apiKey)

    // Today's call counts, in memory: a restart only ever resets them.
    let day = ""
    let total = 0
    const byVisitor = new Map<string, number>()
    const admit = (ip: string): "ok" | "visitor" | "day" => {
      const today = new Date().toISOString().slice(0, 10)
      if (today !== day) {
        day = today
        total = 0
        byVisitor.clear()
      }
      const visitor = createHash("sha256").update(`${today}|${ip}`).digest("hex")
      const used = byVisitor.get(visitor) ?? 0
      if (total >= perDay) return "day"
      if (used >= perVisitor) return "visitor"
      total++
      byVisitor.set(visitor, used + 1)
      return "ok"
    }

    // Watches one call until it closes: transcripts, safety, delegations.
    const watch = (sessionId: string) =>
      Effect.scoped(Effect.gen(function*() {
        const events = yield* Queue.unbounded<SidebandEvent, Cause.Done>()
        const socket = yield* Effect.acquireRelease(
          Effect.sync(() => {
            const ws = new WebSocket(`wss://api.openai.com/v1/live/sessions/${sessionId}/attach`, {
              headers: { Authorization: `Bearer ${key}` }
            } as unknown as string[])
            ws.onmessage = ({ data }) => {
              const text = String(data)
              const type = /"type"\s*:\s*"([^"]+)"/.exec(text)?.[1]
              if (type !== undefined && watched[type] === true) {
                try {
                  Queue.offerUnsafe(events, JSON.parse(text) as SidebandEvent)
                } catch {
                  // a frame that isn't JSON: ignore it
                }
              }
            }
            ws.onclose = () => Queue.endUnsafe(events)
            ws.onerror = () => Queue.endUnsafe(events)
            return ws
          }),
          (ws) => Effect.sync(() => ws.close())
        )
        const send = (message: object) =>
          Effect.sync(() => {
            if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
          })

        // The hard cap on call length.
        yield* Effect.sleep(`${maxMinutes} minutes`).pipe(
          Effect.andThen(send({ type: "session.close" })),
          Effect.forkScoped
        )

        const turns = new Turns()
        let conversationId: string | null = null
        let flaggedTurn = -1 // the visitor turn already answered by the safety check

        // An emergency or crisis gets the fixed reply at once, whether or not
        // the voice model delegates, and the conversation is flagged.
        const checkSafety = Effect.gen(function*() {
          const index = turns.turns.length - 1
          const turn = turns.turns[index]
          if (turn?.role !== "user" || index === flaggedTurn) return
          const flag = flagFor(turn.text)
          if (flag === undefined) return
          flaggedTurn = index
          yield* send({ type: "session.commentary.append", content: flaggedReply[flag], delegation_id: null })
          conversationId = yield* chatLog.record(conversationId, [
            { role: "user", content: redact(turn.text.trim()), flag },
            { role: "assistant", content: flaggedReply[flag] }
          ])
        })

        const delegate = (delegationId: string) =>
          Effect.gen(function*() {
            yield* Effect.sleep(DELEGATION_SETTLE_MS)
            const messages = turns.forConcierge()
            const answer = messages.at(-1)?.role !== "user"
              ? "Sorry, I didn't catch the question. Could you say it again?"
              : yield* concierge.ask({ conversationId, messages }).pipe(
                Effect.map((reply) => {
                  conversationId = reply.conversationId
                  return reply.reply
                }),
                Effect.orElseSucceed(() =>
                  "Sorry, I couldn't look that up just now. Please try again in a moment, or type your question below."
                )
              )
            yield* send({
              type: "session.commentary.append",
              content: answer.slice(0, MAX_COMMENTARY_CHARS),
              delegation_id: delegationId
            })
          })

        yield* Stream.fromQueue(events).pipe(
          Stream.runForEach((event) => {
            switch (event.type) {
              case "session.input_transcript.delta":
                turns.add("user", event.delta ?? "")
                return checkSafety
              case "session.output_transcript.delta":
                turns.add("assistant", event.delta ?? "")
                return Effect.void
              case "session.delegation.created":
                return event.delegation?.target === "client"
                  ? Effect.forkScoped(delegate(event.delegation.id))
                  : Effect.void
              case "error":
                return Effect.logWarning("Ask EADÉN voice error", event.error)
              case "session.closed":
                return Effect.logInfo("Ask EADÉN voice call ended", event.usage).pipe(
                  Effect.andThen(Effect.sync(() => Queue.endUnsafe(events)))
                )
              default:
                return Effect.void
            }
          })
        )
      })).pipe(
        Effect.catchCause((cause) => Effect.logWarning("Ask EADÉN voice sideband dropped", cause))
      )

    yield* router.add("POST", "/api/ask/voice/session", (request) =>
      Effect.gen(function*() {
        const body = yield* request.text.pipe(
          Effect.flatMap((text) => Schema.decodeUnknownEffect(Schema.fromJsonString(SessionBody))(text)),
          Effect.option
        )
        if (Option.isNone(body) || body.value.sdp.trim() === "" || body.value.sdp.length > 20_000) {
          return HttpServerResponse.text("A WebRTC offer is required.", { status: 400, headers: noStore })
        }
        const admitted = admit(clientIp(request))
        if (admitted !== "ok") {
          return HttpServerResponse.text(
            admitted === "visitor"
              ? "You've reached today's voice limit. You can keep chatting by typing."
              : "Voice is busy right now. You can keep chatting by typing.",
            { status: 429, headers: noStore }
          )
        }
        const created = yield* Effect.tryPromise(() =>
          fetch(`${API}/live/sessions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              session: {
                model,
                instructions,
                audio: { output: { voice } },
                delegation: { type: "client" },
                // Inference runs only while someone speaks.
                wake_policy: { type: "speech" },
                idle_timeout_s: 60
              },
              transport: { type: "webrtc", sdp: body.value.sdp }
            })
          }).then(async (response) => {
            if (!response.ok) throw new Error(`live session ${response.status}: ${await response.text()}`)
            return response.json() as Promise<unknown>
          })
        ).pipe(Effect.flatMap(Schema.decodeUnknownEffect(Created)), Effect.option)
        if (Option.isNone(created)) {
          yield* Effect.logWarning("Ask EADÉN voice: couldn't start a call")
          return HttpServerResponse.text("Voice isn't available right now.", { status: 503, headers: noStore })
        }
        yield* Effect.forkDetach(watch(created.value.session.id))
        return HttpServerResponse.jsonUnsafe(
          { sdp: created.value.transport.sdp, maxMinutes },
          { status: 201, headers: noStore }
        )
      }))
  })
)
