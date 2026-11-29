import { AskUnavailable } from "#domain/Ask"
import { Config, Effect, Layer, Option, Redacted, Schema } from "effect"
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse
} from "effect/http"
import { Concierge } from "../services/Concierge.ts"

// Ask EADÉN talks to any OpenAI-compatible Chat Completions endpoint
// (OpenAI, OpenRouter, a self-hosted gateway). Without ASK_API_KEY and
// ASK_MODEL every request answers `NotConfigured`.

const systemPrompt = `You are Ask EADÉN, the guide on the EADÉN Wellness website. EADÉN offers peptide therapies sourced from premier U.S. compounding pharmacies; a licensed medical provider reviews every order. Help visitors understand peptides, compare options, and prepare questions for their provider. Give educational guidance only, never medical advice, diagnoses or dosing instructions, and say that their licensed provider makes all treatment decisions. Keep answers short and calm.`

const config = Config.all({
  apiKey: Config.Redacted("ASK_API_KEY"),
  model: Config.String("ASK_MODEL"),
  baseUrl: Config.String("ASK_BASE_URL").pipe(
    Config.withDefault("https://api.openai.com/v1")
  )
}).pipe(Config.option)

const Completion = Schema.Struct({
  choices: Schema.Array(Schema.Struct({
    message: Schema.Struct({ content: Schema.NullOr(Schema.String) })
  }))
})

export const layer = Layer.effect(
  Concierge,
  Effect.gen(function*() {
    const settings = yield* config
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
    return Concierge.of({
      ask: (messages) =>
        HttpClientRequest.post(`${baseUrl}/chat/completions`).pipe(
          HttpClientRequest.bearerToken(Redacted.value(apiKey)),
          HttpClientRequest.bodyJsonUnsafe({
            model,
            messages: [{ role: "system", content: systemPrompt }, ...messages]
          }),
          client.execute,
          Effect.flatMap(HttpClientResponse.schemaBodyJson(Completion)),
          Effect.flatMap(({ choices }) => {
            const content = choices[0]?.message.content
            return content === undefined || content === null
              ? Effect.fail(new AskUnavailable({ reason: "Failed" }))
              : Effect.succeed(content)
          }),
          Effect.tapError((error) =>
            Effect.logError("Ask EADÉN request failed", error)
          ),
          Effect.mapError(() => new AskUnavailable({ reason: "Failed" }))
        )
    })
  })
).pipe(Layer.provide(FetchHttpClient.layer))
