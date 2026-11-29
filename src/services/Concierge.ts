import { type ChatMessage, AskUnavailable } from "#domain/Ask"
import { Context, Effect, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ShopApi } from "../api/ShopApi.ts"

// Ask EADÉN: one assistant reply for a conversation.
export class Concierge extends Context.Service<Concierge, {
  ask(
    messages: ReadonlyArray<ChatMessage>
  ): Effect.Effect<string, AskUnavailable>
}>()("eaden/Concierge") {
  static readonly layerHttp = Layer.effect(
    Concierge,
    Effect.gen(function*() {
      const client = yield* HttpApiClient.make(ShopApi)
      return Concierge.of({
        ask: (messages) =>
          client.ask.ask({ payload: { messages } }).pipe(
            Effect.map(({ reply }) => reply),
            Effect.mapError((error) =>
              error instanceof AskUnavailable
                ? error
                : new AskUnavailable({ reason: "Failed" })
            )
          )
      })
    })
  )
}
