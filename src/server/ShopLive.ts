import { Effect, Layer, Option } from "effect"
import { HttpServer } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { ShopApi } from "../api/ShopApi.ts"
import { Catalog } from "../services/Catalog.ts"
import { Concierge } from "../services/Concierge.ts"
import { Newsletter } from "../services/Newsletter.ts"
import * as ConciergeLive from "./ConciergeLive.ts"
import * as NewsletterLive from "./NewsletterLive.ts"
import * as SampleStore from "./SampleStore.ts"
import * as ShopifyCatalog from "./ShopifyCatalog.ts"
import { ChatLog } from "./ChatLog.ts"
import { ShopifyAdmin } from "./ShopifyAdmin.ts"
import { SiteDatabase } from "./SiteDatabase.ts"
import { Storefront, storefrontConfig } from "./Storefront.ts"

// The catalog reads Shopify when SHOPIFY_STORE_DOMAIN and
// SHOPIFY_STOREFRONT_PRIVATE_TOKEN are set, and the sample store otherwise.
const StoreServices = Layer.unwrap(Effect.gen(function*() {
  const config = yield* storefrontConfig
  if (Option.isNone(config)) {
    yield* Effect.logWarning(
      "Shopify is not connected: serving the sample catalog. Set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_PRIVATE_TOKEN."
    )
    return SampleStore.catalogLayer
  }
  return ShopifyCatalog.layer.pipe(Layer.provide(Storefront.layer(config.value)))
}))

// Everything the pages, `/api` and the account routes share: the store, Ask
// EADÉN (which reads the catalog), the newsletter, the Admin API and the
// site database. Each is built once.
export const ShopServices = Layer.mergeAll(
  ConciergeLive.layer,
  NewsletterLive.layer
).pipe(
  Layer.provideMerge(StoreServices),
  Layer.provideMerge(ChatLog.layer),
  Layer.provideMerge(ShopifyAdmin.layer),
  Layer.provideMerge(SiteDatabase.layer)
)

const CatalogHandlers = HttpApiBuilder.group(
  ShopApi,
  "catalog",
  Effect.fn(function*(handlers) {
    const catalog = yield* Catalog
    return handlers
      .handle("list", ({ query, headers }) =>
        catalog.list({
          collection: query.collection,
          buyerIp: headers["fly-client-ip"]
        }))
      .handle("get", ({ params, headers }) =>
        catalog.get({
          handle: params.handle,
          buyerIp: headers["fly-client-ip"]
        }))
      .handle("recommendations", ({ params, headers }) =>
        catalog.recommendations({
          handle: params.handle,
          buyerIp: headers["fly-client-ip"]
        }))
  })
)

const AskHandlers = HttpApiBuilder.group(
  ShopApi,
  "ask",
  Effect.fn(function*(handlers) {
    const concierge = yield* Concierge
    return handlers.handle("ask", ({ payload }) => concierge.ask(payload))
  })
)

const NewsletterHandlers = HttpApiBuilder.group(
  ShopApi,
  "newsletter",
  Effect.fn(function*(handlers) {
    const newsletter = yield* Newsletter
    return handlers.handle("subscribe", ({ payload }) =>
      newsletter.subscribe(payload.email))
  })
)

export const ShopApiLive = HttpApiBuilder.layer(ShopApi).pipe(
  Layer.provide([
    CatalogHandlers,
    AskHandlers,
    NewsletterHandlers,
    HttpServer.layerServices
  ])
)
