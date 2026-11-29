import { Query } from "@effect/ui"
import { Schema } from "effect"
import { Image, Money } from "./Product.ts"

export const CartLine = Schema.Struct({
  id: Schema.String,
  quantity: Schema.Int,
  merchandiseId: Schema.String,
  handle: Schema.String,
  title: Schema.String,
  tagline: Schema.String,
  image: Schema.NullOr(Image),
  cost: Money
})
export type CartLine = typeof CartLine.Type

// `checkoutUrl` is Shopify's hosted checkout. The sample store has none.
export const Cart = Schema.Struct({
  id: Schema.String,
  checkoutUrl: Schema.NullOr(Schema.String),
  totalQuantity: Schema.Int,
  subtotal: Money,
  lines: Schema.Array(CartLine)
})
export type Cart = typeof Cart.Type

export const CartLineInput = Schema.Struct({
  merchandiseId: Schema.String,
  quantity: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))
})
export type CartLineInput = typeof CartLineInput.Type

export const CartLineUpdate = Schema.Struct({
  id: Schema.String,
  quantity: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))
})
export type CartLineUpdate = typeof CartLineUpdate.Type

export class CartUnavailable
  extends Schema.TaggedError<CartUnavailable>()("CartUnavailable", {
    reason: Schema.String
  })
{}

// The browser keeps the Shopify cart id here between visits.
export const cartStorageKey = "eaden.cartId"

// Every query of the cart carries this tag, so a cart change refetches it.
export const CartTag = Query.Tag("cart")
