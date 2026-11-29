import { type Cart, CartUnavailable } from "#domain/Cart"
import { Money } from "#domain/Product"
import { Effect, Layer, Schema } from "effect"
import { Carts } from "../services/Carts.ts"
import { pageContent, ShopifyImage, toImage } from "./ShopifyCatalog.ts"
import { Storefront } from "./Storefront.ts"

const cartFragment = `
fragment CartFields on Cart {
  id
  checkoutUrl
  totalQuantity
  cost { subtotalAmount { amount currencyCode } }
  lines(first: 100) {
    nodes {
      id
      quantity
      cost { totalAmount { amount currencyCode } }
      merchandise {
        ... on ProductVariant {
          id
          image { url altText width height }
          product {
            handle
            title
            featuredImage { url altText width height }
            page: metafield(namespace: "custom", key: "page") { value }
          }
        }
      }
    }
  }
}`

const ShopifyCart = Schema.Struct({
  id: Schema.String,
  checkoutUrl: Schema.String,
  totalQuantity: Schema.Int,
  cost: Schema.Struct({ subtotalAmount: Money }),
  lines: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({
      id: Schema.String,
      quantity: Schema.Int,
      cost: Schema.Struct({ totalAmount: Money }),
      merchandise: Schema.Struct({
        id: Schema.String,
        image: Schema.NullOr(ShopifyImage),
        product: Schema.Struct({
          handle: Schema.String,
          title: Schema.String,
          featuredImage: Schema.NullOr(ShopifyImage),
          page: Schema.NullOr(Schema.Struct({ value: Schema.String }))
        })
      })
    }))
  })
})

const Mutation = Schema.Struct({
  cart: Schema.NullOr(ShopifyCart),
  userErrors: Schema.Array(Schema.Struct({ message: Schema.String }))
})

const toCart = (cart: typeof ShopifyCart.Type): Cart => ({
  id: cart.id,
  checkoutUrl: cart.checkoutUrl,
  totalQuantity: cart.totalQuantity,
  subtotal: cart.cost.subtotalAmount,
  lines: cart.lines.nodes.map((line) => {
    const { product } = line.merchandise
    const image = line.merchandise.image ?? product.featuredImage
    return {
      id: line.id,
      quantity: line.quantity,
      merchandiseId: line.merchandise.id,
      handle: product.handle,
      title: product.title,
      tagline: pageContent(product.page).tagline ?? "",
      image: image === null ? null : toImage(image, product.title),
      cost: line.cost.totalAmount
    }
  })
})

const fromMutation = (result: typeof Mutation.Type) =>
  result.cart === null || result.userErrors.length > 0
    ? Effect.fail(
      new CartUnavailable({
        reason: result.userErrors.map((e) => e.message).join("; ") ||
          "Shopify returned no cart"
      })
    )
    : Effect.succeed(toCart(result.cart))

const unavailable = Effect.mapError((error: { readonly message: string }) =>
  new CartUnavailable({ reason: error.message })
)

export const layer = Layer.effect(
  Carts,
  Effect.gen(function*() {
    const storefront = yield* Storefront
    return Carts.of({
      get: ({ id, buyerIp }) =>
        storefront.query(
          `query Cart($id: ID!) { cart(id: $id) { ...CartFields } }
${cartFragment}`,
          { id },
          Schema.Struct({ cart: Schema.NullOr(ShopifyCart) }),
          buyerIp
        ).pipe(
          Effect.map(({ cart }) => cart === null ? null : toCart(cart)),
          unavailable
        ),
      create: ({ lines, buyerIp }) =>
        storefront.query(
          `mutation CartCreate($lines: [CartLineInput!]) {
  cartCreate(input: { lines: $lines }) {
    cart { ...CartFields }
    userErrors { message }
  }
}
${cartFragment}`,
          { lines },
          Schema.Struct({ cartCreate: Mutation }),
          buyerIp
        ).pipe(unavailable, Effect.flatMap(({ cartCreate }) => fromMutation(cartCreate))),
      addLines: ({ id, lines, buyerIp }) =>
        storefront.query(
          `mutation CartLinesAdd($id: ID!, $lines: [CartLineInput!]!) {
  cartLinesAdd(cartId: $id, lines: $lines) {
    cart { ...CartFields }
    userErrors { message }
  }
}
${cartFragment}`,
          { id, lines },
          Schema.Struct({ cartLinesAdd: Mutation }),
          buyerIp
        ).pipe(unavailable, Effect.flatMap(({ cartLinesAdd }) => fromMutation(cartLinesAdd))),
      // Shopify removes a line whose quantity is set to 0.
      updateLines: ({ id, lines, buyerIp }) =>
        storefront.query(
          `mutation CartLinesUpdate($id: ID!, $lines: [CartLineUpdateInput!]!) {
  cartLinesUpdate(cartId: $id, lines: $lines) {
    cart { ...CartFields }
    userErrors { message }
  }
}
${cartFragment}`,
          { id, lines },
          Schema.Struct({ cartLinesUpdate: Mutation }),
          buyerIp
        ).pipe(unavailable, Effect.flatMap(({ cartLinesUpdate }) => fromMutation(cartLinesUpdate)))
    })
  })
)
