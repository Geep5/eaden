import { Cart, CartTag, CartUnavailable } from "#domain/Cart"
import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { Carts } from "../services/Carts.ts"

// `null` when Shopify no longer knows the cart, such as after checkout.
export class GetCart extends Query.Service<GetCart>()(
  "cart/GetCart",
  {
    args: { id: Schema.String },
    success: Schema.NullOr(Cart),
    error: CartUnavailable,
    staleTime: "30 seconds",
    tags: [CartTag]
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const carts = yield* Carts
      return ({ id }) => carts.get({ id })
    })
  )
}
