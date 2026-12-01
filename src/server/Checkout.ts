import { CartUnavailable } from "#domain/Cart"
import { Context, Effect, Layer, Schema } from "effect"
import { Storefront } from "./Storefront.ts"

// The URL a cart checks out at. With a signed-in customer's verified email,
// the cart's buyer identity is set first, so Shopify's checkout opens with
// that email filled in.
export class Checkout extends Context.Service<Checkout, {
  url(request: {
    readonly cartId: string
    readonly buyerEmail: string | null
    readonly buyerIp: string | undefined
  }): Effect.Effect<string | null, CartUnavailable>
}>()("eaden/Checkout") {
  static readonly layerShopify = Layer.effect(
    Checkout,
    Effect.gen(function*() {
      const storefront = yield* Storefront
      const unavailable = Effect.mapError((error: { readonly message: string }) =>
        new CartUnavailable({ reason: error.message })
      )
      return Checkout.of({
        url: ({ cartId, buyerEmail, buyerIp }) =>
          buyerEmail === null
            ? storefront.query(
              `query CheckoutUrl($id: ID!) { cart(id: $id) { checkoutUrl } }`,
              { id: cartId },
              Schema.Struct({
                cart: Schema.NullOr(Schema.Struct({ checkoutUrl: Schema.String }))
              }),
              buyerIp
            ).pipe(
              Effect.map(({ cart }) => cart?.checkoutUrl ?? null),
              unavailable
            )
            : storefront.query(
              `mutation SignedInCheckout($id: ID!, $email: String!) {
  cartBuyerIdentityUpdate(cartId: $id, buyerIdentity: { email: $email }) {
    cart { checkoutUrl }
    userErrors { message }
  }
}`,
              { id: cartId, email: buyerEmail },
              Schema.Struct({
                cartBuyerIdentityUpdate: Schema.Struct({
                  cart: Schema.NullOr(
                    Schema.Struct({ checkoutUrl: Schema.String })
                  ),
                  userErrors: Schema.Array(
                    Schema.Struct({ message: Schema.String })
                  )
                })
              }),
              buyerIp
            ).pipe(
              unavailable,
              Effect.flatMap(({ cartBuyerIdentityUpdate: { cart, userErrors } }) =>
                userErrors.length > 0
                  ? Effect.fail(
                    new CartUnavailable({
                      reason: userErrors.map((e) => e.message).join("; ")
                    })
                  )
                  : Effect.succeed(cart?.checkoutUrl ?? null)
              )
            )
      })
    })
  )

  // The sample store has no checkout.
  static readonly layerSample = Layer.succeed(Checkout)(
    Checkout.of({ url: () => Effect.succeed(null) })
  )
}
