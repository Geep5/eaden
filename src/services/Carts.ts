import {
  type Cart,
  type CartLineInput,
  type CartLineUpdate,
  CartUnavailable
} from "#domain/Cart"
import { Context, Effect, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ShopApi } from "../api/ShopApi.ts"

export interface CartRequest {
  readonly buyerIp?: string | undefined
}

// Shopify carts. `get` answers `null` for an id Shopify no longer knows,
// such as one that checked out.
export class Carts extends Context.Service<Carts, {
  get(
    request: CartRequest & { readonly id: string }
  ): Effect.Effect<Cart | null, CartUnavailable>
  create(
    request: CartRequest & { readonly lines: ReadonlyArray<CartLineInput> }
  ): Effect.Effect<Cart, CartUnavailable>
  addLines(
    request: CartRequest & {
      readonly id: string
      readonly lines: ReadonlyArray<CartLineInput>
    }
  ): Effect.Effect<Cart, CartUnavailable>
  updateLines(
    request: CartRequest & {
      readonly id: string
      readonly lines: ReadonlyArray<CartLineUpdate>
    }
  ): Effect.Effect<Cart, CartUnavailable>
}>()("eaden/Carts") {
  static readonly layerHttp = Layer.effect(
    Carts,
    Effect.gen(function*() {
      const client = yield* HttpApiClient.make(ShopApi)
      const unavailable = Effect.mapError((error: unknown) =>
        error instanceof CartUnavailable
          ? error
          : new CartUnavailable({ reason: String(error) })
      )
      return Carts.of({
        get: ({ id }) =>
          client.cart.get({ params: { id }, headers: {} }).pipe(unavailable),
        create: ({ lines }) =>
          client.cart.create({ payload: { lines }, headers: {} }).pipe(
            unavailable
          ),
        addLines: ({ id, lines }) =>
          client.cart.addLines({ params: { id }, payload: { lines }, headers: {} })
            .pipe(unavailable),
        updateLines: ({ id, lines }) =>
          client.cart.updateLines({
            params: { id },
            payload: { lines },
            headers: {}
          }).pipe(unavailable)
      })
    })
  )
}
