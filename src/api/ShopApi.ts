import { AskReply, AskRequest, AskUnavailable } from "#domain/Ask"
import {
  Cart,
  CartLineInput,
  CartLineUpdate,
  CartUnavailable
} from "#domain/Cart"
import { NewsletterSignup, NewsletterUnavailable } from "#domain/Newsletter"
import { CatalogUnavailable, Product, ProductCard } from "#domain/Product"
import { Schema } from "effect"
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema
} from "effect/http-api"

// Fly sets `Fly-Client-IP` on every request. The server forwards it to
// Shopify as `Shopify-Storefront-Buyer-IP` for bot protection.
const buyer = { "fly-client-ip": Schema.optional(Schema.String) }

const catalogError = CatalogUnavailable.pipe(HttpApiSchema.status(503))
const cartError = CartUnavailable.pipe(HttpApiSchema.status(503))

export class ShopApi extends HttpApi.make("shop")
  .add(
    HttpApiGroup.make("catalog")
      .add(
        HttpApiEndpoint.get("list", "/api/products", {
          query: { collection: Schema.optional(Schema.String) },
          headers: buyer,
          success: Schema.Array(ProductCard),
          error: catalogError
        })
      )
      .add(
        HttpApiEndpoint.get("get", "/api/products/:handle", {
          params: { handle: Schema.String },
          headers: buyer,
          success: Schema.NullOr(Product),
          error: catalogError
        })
      )
      .add(
        HttpApiEndpoint.get(
          "recommendations",
          "/api/products/:handle/recommendations",
          {
            params: { handle: Schema.String },
            headers: buyer,
            success: Schema.Array(ProductCard),
            error: catalogError
          }
        )
      )
  )
  .add(
    HttpApiGroup.make("cart")
      .add(
        HttpApiEndpoint.get("get", "/api/carts/:id", {
          params: { id: Schema.String },
          headers: buyer,
          success: Schema.NullOr(Cart),
          error: cartError
        })
      )
      .add(
        HttpApiEndpoint.post("create", "/api/carts", {
          headers: buyer,
          payload: Schema.Struct({ lines: Schema.Array(CartLineInput) }),
          success: Cart,
          error: cartError
        })
      )
      .add(
        HttpApiEndpoint.post("addLines", "/api/carts/:id/lines", {
          params: { id: Schema.String },
          headers: buyer,
          payload: Schema.Struct({ lines: Schema.Array(CartLineInput) }),
          success: Cart,
          error: cartError
        })
      )
      .add(
        HttpApiEndpoint.patch("updateLines", "/api/carts/:id/lines", {
          params: { id: Schema.String },
          headers: buyer,
          payload: Schema.Struct({ lines: Schema.Array(CartLineUpdate) }),
          success: Cart,
          error: cartError
        })
      )
  )
  .add(
    HttpApiGroup.make("ask").add(
      HttpApiEndpoint.post("ask", "/api/ask", {
        payload: AskRequest,
        success: AskReply,
        error: AskUnavailable.pipe(HttpApiSchema.status(503))
      })
    )
  )
  .add(
    HttpApiGroup.make("newsletter").add(
      HttpApiEndpoint.post("subscribe", "/api/newsletter", {
        payload: NewsletterSignup,
        error: NewsletterUnavailable.pipe(HttpApiSchema.status(503))
      })
    )
  )
{}
