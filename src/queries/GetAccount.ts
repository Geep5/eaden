import { AccountState, AccountUnavailable } from "#domain/Account"
import { Query } from "@effect/ui"
import { Effect } from "effect"
import { CustomerAccount } from "../services/CustomerAccount.ts"

export class GetAccount extends Query.Service<GetAccount>()(
  "account/GetAccount",
  {
    success: AccountState,
    error: AccountUnavailable,
    staleTime: "1 minute"
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const account = yield* CustomerAccount
      return () => account.current
    })
  )
}
