import { AskUnavailable, type ChatMessage } from "#domain/Ask"
import { Config, Duration, Effect, Layer, Option, Redacted, Schema } from "effect"
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse
} from "effect/http"
import { Catalog } from "../services/Catalog.ts"
import { Concierge } from "../services/Concierge.ts"
import { ChatLog } from "./ChatLog.ts"
import { benefitMatrix } from "./concierge/benefitMatrix.ts"
import { instructions } from "./concierge/instructions.ts"
import { flagFor, flaggedReply, redact } from "./concierge/safety.ts"

// Ask EADÉN talks to any OpenAI-compatible Chat Completions endpoint
// (OpenAI, OpenRouter, a self-hosted gateway). Without ASK_API_KEY and
// ASK_MODEL every request answers `NotConfigured`. Each turn: the safety
// check, redaction, the model, then both sides saved to the transcript.

const config = Config.all({
  apiKey: Config.Redacted("ASK_API_KEY"),
  model: Config.String("ASK_MODEL"),
  baseUrl: Config.String("ASK_BASE_URL").pipe(
    Config.withDefault("https://api.openai.com/v1")
  )
}).pipe(Config.option)

// The model sees the latest turns only; longer chats lose their opening.
const HISTORY_LIMIT = 20

const Completion = Schema.Struct({
  choices: Schema.Array(Schema.Struct({
    message: Schema.Struct({ content: Schema.NullOr(Schema.String) })
  }))
})

export const layer = Layer.effect(
  Concierge,
  Effect.gen(function*() {
    const settings = yield* config
    const catalog = yield* Catalog
    const log = yield* ChatLog
    const client = (yield* HttpClient.HttpClient).pipe(
      HttpClient.filterStatusOk
    )
    if (Option.isNone(settings)) {
      yield* Effect.logWarning(
        "Ask EADÉN is off: set ASK_API_KEY and ASK_MODEL to enable it"
      )
      return Concierge.of({
        ask: () => Effect.fail(new AskUnavailable({ reason: "NotConfigured" }))
      })
    }
    const { apiKey, model, baseUrl } = settings.value

    // The catalog the assistant may recommend from, refreshed every ten
    // minutes so new products show up without a restart.
    const systemPrompt = yield* Effect.cachedWithTTL(
      catalog.list({}).pipe(
        Effect.map((products) =>
          products.map((p) => `- ${p.title}: ${p.tagline}`).join("\n")
        ),
        Effect.orElseSucceed(() => "(catalog unavailable: recommend no specific product)"),
        Effect.map((list) => instructions(list, benefitMatrix))
      ),
      Duration.minutes(10)
    )

    const complete = (messages: ReadonlyArray<ChatMessage>) =>
      Effect.gen(function*() {
        const system = yield* systemPrompt
        const { choices } = yield* HttpClientRequest.post(
          `${baseUrl}/chat/completions`
        ).pipe(
          HttpClientRequest.bearerToken(Redacted.value(apiKey)),
          HttpClientRequest.bodyJsonUnsafe({
            model,
            reasoning_effort: "low",
            messages: [{ role: "system", content: system }, ...messages]
          }),
          client.execute,
          Effect.flatMap(HttpClientResponse.schemaBodyJson(Completion))
        )
        const content = choices[0]?.message.content?.trim()
        return content === undefined || content === ""
          ? yield* new AskUnavailable({ reason: "Failed" })
          : content
      })

    return Concierge.of({
      ask: ({ conversationId, messages }) =>
        Effect.gen(function*() {
          const last = messages.at(-1)
          if (last === undefined || last.role !== "user") {
            return yield* new AskUnavailable({ reason: "Failed" })
          }
          const question = redact(last.content)
          const flag = flagFor(last.content)
          const reply = flag === undefined
            ? yield* complete(
              messages.slice(-HISTORY_LIMIT).map((m) =>
                m.role === "user" ? { ...m, content: redact(m.content) } : m
              )
            )
            : flaggedReply[flag]
          const id = yield* log.record(conversationId, [
            { role: "user", content: question, flag },
            { role: "assistant", content: reply }
          ])
          return { conversationId: id, reply }
        }).pipe(
          Effect.tapError((error) =>
            Effect.logError("Ask EADÉN request failed", error)
          ),
          Effect.mapError(() => new AskUnavailable({ reason: "Failed" }))
        )
    })
  })
).pipe(Layer.provide(FetchHttpClient.layer))
