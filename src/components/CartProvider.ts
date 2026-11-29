import { CartTag, cartStorageKey } from "#domain/Cart"
import { Command, Subscription, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema, Stream } from "effect"
import { Carts } from "../services/Carts.ts"

// Owns the visitor's cart: which Shopify cart is theirs, whether the drawer
// is open and which product is being added. Any component inside it adds to
// the cart with `$.send(CartProvider, CartProviderMessage.RequestedAddToCart(...))`.
// The cart's contents come from the `GetCart` query, keyed by `cartId`.

export const CartProviderMessage = UiSchema.TaggedEnum({
  LoadedStoredCart: { cartId: Schema.NullOr(Schema.String) },
  RequestedAddToCart: { merchandiseId: Schema.String },
  RequestedOpenCart: {},
  RequestedCloseCart: {},
  RequestedUpdateCartLine: { lineId: Schema.String, quantity: Schema.Int },
  SucceededAddToCart: { cartId: Schema.String },
  FailedAddToCart: { reason: Schema.String },
  SucceededUpdateCartLine: {},
  FailedUpdateCartLine: { reason: Schema.String }
})
export type CartProviderMessage = typeof CartProviderMessage.Type

const CartProviderModel = Schema.Struct({
  cartId: Schema.NullOr(Schema.String),
  loaded: Schema.Boolean,
  open: Schema.Boolean,
  adding: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String)
})

const remember = (cartId: string) =>
  Effect.sync(() => localStorage.setItem(cartStorageKey, cartId))

// A stored cart Shopify no longer accepts, such as one that checked out,
// is replaced by a new one.
export class AddToCart extends Command.Service<AddToCart>()(
  "cart/AddToCart",
  {
    args: {
      cartId: Schema.NullOr(Schema.String),
      merchandiseId: Schema.String
    },
    success: CartProviderMessage,
    invalidates: () => [CartTag]
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const carts = yield* Carts
      return ({ cartId, merchandiseId }) => {
        const lines = [{ merchandiseId, quantity: 1 }]
        const write = cartId === null
          ? carts.create({ lines })
          : carts.addLines({ id: cartId, lines }).pipe(
            Effect.catchTag("CartUnavailable", () => carts.create({ lines }))
          )
        return write.pipe(
          Effect.tap((cart) => remember(cart.id)),
          Effect.match({
            onSuccess: (cart) =>
              CartProviderMessage.SucceededAddToCart({ cartId: cart.id }),
            onFailure: (error) =>
              CartProviderMessage.FailedAddToCart({ reason: error.reason })
          })
        )
      }
    })
  )
}

// Quantity 0 removes the line.
export class UpdateCartLine extends Command.Service<UpdateCartLine>()(
  "cart/UpdateCartLine",
  {
    args: {
      cartId: Schema.String,
      lineId: Schema.String,
      quantity: Schema.Int
    },
    success: CartProviderMessage,
    mode: "queue",
    invalidates: () => [CartTag]
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const carts = yield* Carts
      return ({ cartId, lineId, quantity }) =>
        carts.updateLines({ id: cartId, lines: [{ id: lineId, quantity }] })
          .pipe(
            Effect.match({
              onSuccess: () => CartProviderMessage.SucceededUpdateCartLine(),
              onFailure: (error) =>
                CartProviderMessage.FailedUpdateCartLine({
                  reason: error.reason
                })
            })
          )
    })
  )
}

const shared = Schema.Struct({
  cartId: Schema.NullOr(Schema.String),
  open: Schema.Boolean,
  adding: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String)
})

// Headless components can't take `Component.provide`, so the root provides
// `AddToCart.layer` and `UpdateCartLine.layer`.
export const CartProvider = Html.component({
  name: "CartProvider",
  model: CartProviderModel,
  message: CartProviderMessage,
  shares: {
    value: ({ model }) => ({
      cartId: model.cartId,
      open: model.open,
      adding: model.adding,
      error: model.error
    }),
    schema: shared,
    receives: [
      "RequestedAddToCart",
      "RequestedOpenCart",
      "RequestedCloseCart",
      "RequestedUpdateCartLine"
    ]
  },
  restore: (model) => ({ ...model, open: false, adding: null, error: null })
}).make({
  init: () => ({
    cartId: null,
    loaded: false,
    open: false,
    adding: null,
    error: null
  }),
  update: {
    LoadedStoredCart: ($, { cartId }) => $.evolve({ cartId, loaded: true }),
    RequestedAddToCart: ($, { merchandiseId }) =>
      $.model.adding !== null
        ? $.model
        : $.evolve({ adding: merchandiseId, error: null }).run(
          AddToCart.make({ cartId: $.model.cartId, merchandiseId })
        ),
    SucceededAddToCart: ($, { cartId }) =>
      $.evolve({ cartId, adding: null, open: true }),
    FailedAddToCart: ($, { reason }) =>
      $.evolve({ adding: null, error: reason }),
    RequestedOpenCart: ($) => $.evolve({ open: true }),
    RequestedCloseCart: ($) => $.evolve({ open: false }),
    RequestedUpdateCartLine: ($, { lineId, quantity }) =>
      $.model.cartId === null
        ? $.model
        : $.evolve({ error: null }).run(
          UpdateCartLine.make({ cartId: $.model.cartId, lineId, quantity })
        ),
    SucceededUpdateCartLine: ($) => $.model,
    FailedUpdateCartLine: ($, { reason }) => $.evolve({ error: reason })
  },
  // The stored id is read once in the browser, after hydration, so the
  // server's render and the client's first render agree.
  subscriptions: ({ model }) => [
    !model.loaded &&
    Subscription.make(
      "storedCart",
      Stream.fromEffect(
        Effect.sync(() =>
          CartProviderMessage.LoadedStoredCart({
            cartId: localStorage.getItem(cartStorageKey)
          })
        )
      )
    )
  ],
  parts: (_, model) => ({ cartId: model.cartId, open: model.open })
})
