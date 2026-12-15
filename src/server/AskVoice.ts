import { Config, Effect, Option, Redacted } from "effect"
import { HttpRouter, type HttpServerRequest, HttpServerResponse } from "effect/http"
import { createHash } from "node:crypto"
import { ChatLog } from "./ChatLog.ts"

// Ask EADÉN by voice, as press-and-hold: the visitor holds the microphone,
// the recording comes here to be transcribed, and the page sends the text as
// an ordinary chat message (so the concierge, its safety check and the saved
// transcript stay exactly as for typed chat). Every reply is then spoken:
// the page asks for the conversation's latest reply as audio.
//
//   POST /api/ask/transcribe          raw audio (≤ 3 MB)  ->  {text}
//   GET  /api/ask/speech?conversation=ID                  ->  audio/mpeg
//
// Speech only ever reads a reply the concierge already saved, so the
// endpoint can't be used to voice arbitrary text. Both are capped per
// visitor and per day so a public page can't run up the bill; visitors are
// never told about the caps (a capped request looks like a hiccup).

const config = Config.all({
  apiKey: Config.Redacted("ASK_API_KEY"),
  transcribeModel: Config.String("ASK_TRANSCRIBE_MODEL").pipe(Config.withDefault("gpt-4o-mini-transcribe")),
  speechModel: Config.String("ASK_SPEECH_MODEL").pipe(Config.withDefault("gpt-4o-mini-tts")),
  voice: Config.String("ASK_SPEECH_VOICE").pipe(Config.withDefault("marin")),
  perVisitor: Config.Number("ASK_VOICE_PER_VISITOR").pipe(Config.withDefault(120)),
  perDay: Config.Number("ASK_VOICE_PER_DAY").pipe(Config.withDefault(3000))
}).pipe(Config.option)

const API = "https://api.openai.com/v1"
const MAX_AUDIO_BYTES = 3 << 20
const MAX_SPEECH_CHARS = 3500
const noStore = { "cache-control": "no-store" }

// Product names the transcriber would otherwise mishear.
const vocabulary =
  "EADÉN, Ask EADÉN, peptides, GHK-Cu, BPC-157, TB-500, KPV, tirzepatide, MOTS-C, NAD+, Epitalon, PT-141, oxytocin, semaglutide"

const speechStyle =
  "Warm, calm and unhurried, like a premium wellness concierge. Natural, friendly pacing; never salesy."

const extension = (type: string) =>
  type.includes("mp4") || type.includes("m4a") || type.includes("aac")
    ? "m4a"
    : type.includes("ogg")
    ? "ogg"
    : type.includes("wav")
    ? "wav"
    : type.includes("mpeg")
    ? "mp3"
    : "webm"

// A reply as it should sound: no Markdown marks, links read as their text,
// bare web addresses left out, and the brand said like the biblical garden,
// "Eden" (the voice would otherwise spell out or misread EADÉN).
const speakable = (text: string) =>
  text
    .normalize("NFC")
    .replace(/\bea[dḋ][eéè]n(?=wellness)/gi, "Eden ")
    .replace(/\bea[dḋ][eéè]n\b/gi, "Eden")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_`#>]+/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, MAX_SPEECH_CHARS)

const clientIp = (request: HttpServerRequest.HttpServerRequest) =>
  request.headers["fly-client-ip"] ??
    request.headers["x-forwarded-for"]?.split(",")[0]?.trim() ?? ""

export const AskVoiceRoutes = HttpRouter.use((router) =>
  Effect.gen(function*() {
    const settings = yield* config
    const chatLog = yield* ChatLog

    if (Option.isNone(settings)) {
      yield* Effect.logWarning("Ask EADÉN voice is off: set ASK_API_KEY to enable it")
      const off = () =>
        Effect.succeed(HttpServerResponse.text("Voice isn't available.", { status: 503, headers: noStore }))
      yield* router.add("POST", "/api/ask/transcribe", off)
      yield* router.add("GET", "/api/ask/speech", off)
      return
    }
    const { apiKey, transcribeModel, speechModel, voice, perVisitor, perDay } = settings.value
    const key = Redacted.value(apiKey)

    // Today's request counts, in memory: a restart only ever resets them.
    let day = ""
    let total = 0
    const byVisitor = new Map<string, number>()
    const admit = (request: HttpServerRequest.HttpServerRequest) => {
      const today = new Date().toISOString().slice(0, 10)
      if (today !== day) {
        day = today
        total = 0
        byVisitor.clear()
      }
      const visitor = createHash("sha256").update(`${today}|${clientIp(request)}`).digest("hex")
      const used = byVisitor.get(visitor) ?? 0
      if (total >= perDay || used >= perVisitor) return false
      total++
      byVisitor.set(visitor, used + 1)
      return true
    }
    const unavailable = HttpServerResponse.text("Voice isn't available right now.", { status: 503, headers: noStore })

    yield* router.add("POST", "/api/ask/transcribe", (request) =>
      Effect.gen(function*() {
        const type = request.headers["content-type"] ?? ""
        if (!type.startsWith("audio/")) {
          return HttpServerResponse.text("Send the recording as audio.", { status: 415, headers: noStore })
        }
        const audio = yield* request.arrayBuffer.pipe(Effect.option)
        if (Option.isNone(audio) || audio.value.byteLength === 0 || audio.value.byteLength > MAX_AUDIO_BYTES) {
          return HttpServerResponse.text("That recording is empty or too long.", { status: 413, headers: noStore })
        }
        if (!admit(request)) return unavailable
        const form = new FormData()
        form.append("model", transcribeModel)
        form.append("language", "en")
        form.append("prompt", vocabulary)
        form.append("file", new Blob([audio.value], { type }), `question.${extension(type)}`)
        const text = yield* Effect.tryPromise(() =>
          fetch(`${API}/audio/transcriptions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${key}` },
            body: form
          }).then(async (response) => {
            if (!response.ok) throw new Error(`transcription ${response.status}: ${await response.text()}`)
            const body = await response.json() as { text?: unknown }
            return typeof body.text === "string" ? body.text.trim() : ""
          })
        ).pipe(
          Effect.tapError((error) => Effect.logWarning("Ask EADÉN transcription failed", error)),
          Effect.option
        )
        return Option.isNone(text)
          ? unavailable
          : HttpServerResponse.jsonUnsafe({ text: text.value }, { headers: noStore })
      }))

    yield* router.add("GET", "/api/ask/speech", (request) =>
      Effect.gen(function*() {
        const id = new URL(request.url, "http://x").searchParams.get("conversation") ?? ""
        const lines = id === "" ? null : yield* chatLog.transcript(id)
        const reply = lines?.findLast((line) => line.role === "assistant")
        const text = reply === undefined ? "" : speakable(reply.content)
        if (text === "") return HttpServerResponse.text("Nothing to say.", { status: 404, headers: noStore })
        if (!admit(request)) return unavailable
        const upstream = yield* Effect.tryPromise(() =>
          fetch(`${API}/audio/speech`, {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              model: speechModel,
              voice,
              input: text,
              instructions: speechStyle,
              response_format: "mp3"
            })
          }).then(async (response) => {
            if (!response.ok || response.body === null) {
              throw new Error(`speech ${response.status}: ${await response.text()}`)
            }
            return response
          })
        ).pipe(
          Effect.tapError((error) => Effect.logWarning("Ask EADÉN speech failed", error)),
          Effect.option
        )
        if (Option.isNone(upstream)) return unavailable
        // Streamed through as it's made, so playback starts before the end.
        return HttpServerResponse.fromWeb(
          new Response(upstream.value.body, {
            headers: { "content-type": "audio/mpeg", ...noStore }
          })
        )
      }))
  })
)
