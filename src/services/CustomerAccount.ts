import { AccountState, AccountUnavailable } from "#domain/Account"
import { Context, Effect, Layer } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"

// The signed-in customer, read from `/api/account`. Only the browser has the
// session cookie, so components that use it keep their Layer off the server
// (`Component.provide(..., { server: false })`).
export class CustomerAccount extends Context.Service<CustomerAccount, {
  readonly current: Effect.Effect<AccountState, AccountUnavailable>
}>()("eaden/CustomerAccount") {
  static readonly layerHttp = Layer.effect(
    CustomerAccount,
    Effect.gen(function*() {
      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.filterStatusOk
      )
      return CustomerAccount.of({
        current: client.get("/api/account").pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(AccountState)),
          Effect.mapError((error) =>
            new AccountUnavailable({ reason: String(error) })
          )
        )
      })
    })
  )
}
