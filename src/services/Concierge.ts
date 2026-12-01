import { type AskReply, type AskRequest, AskUnavailable } from "#domain/Ask"
import { Context, Effect, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ShopApi } from "../api/ShopApi.ts"

// Ask EADÉN: one assistant reply for a conversation.
export class Concierge extends Context.Service<Concierge, {
  ask(request: AskRequest): Effect.Effect<AskReply, AskUnavailable>
}>()("eaden/Concierge") {
  static readonly layerHttp = Layer.effect(
    Concierge,
    Effect.gen(function*() {
      const client = yield* HttpApiClient.make(ShopApi)
      return Concierge.of({
        ask: (request) =>
          client.ask.ask({ payload: request }).pipe(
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
