import { NewsletterUnavailable } from "#domain/Newsletter"
import { Context, Effect, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ShopApi } from "../api/ShopApi.ts"

export class Newsletter extends Context.Service<Newsletter, {
  subscribe(email: string): Effect.Effect<void, NewsletterUnavailable>
}>()("eaden/Newsletter") {
  static readonly layerHttp = Layer.effect(
    Newsletter,
    Effect.gen(function*() {
      const client = yield* HttpApiClient.make(ShopApi)
      return Newsletter.of({
        subscribe: (email) =>
          client.newsletter.subscribe({ payload: { email } }).pipe(
            Effect.mapError((error) =>
              error instanceof NewsletterUnavailable
                ? error
                : new NewsletterUnavailable({ reason: "Failed" })
            )
          )
      })
    })
  )
}
