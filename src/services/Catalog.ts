import {
  CatalogUnavailable,
  type Product,
  type ProductCard
} from "#domain/Product"
import { Context, Effect, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ShopApi } from "../api/ShopApi.ts"

export interface CatalogRequest {
  readonly buyerIp?: string | undefined
}

// Products and collections. The browser reads them through `/api`
// (`layerHttp`); the server reads Shopify directly (`src/server`).
export class Catalog extends Context.Service<Catalog, {
  list(
    request: CatalogRequest & { readonly collection?: string | undefined }
  ): Effect.Effect<ReadonlyArray<ProductCard>, CatalogUnavailable>
  get(
    request: CatalogRequest & { readonly handle: string }
  ): Effect.Effect<Product | null, CatalogUnavailable>
  recommendations(
    request: CatalogRequest & { readonly handle: string }
  ): Effect.Effect<ReadonlyArray<ProductCard>, CatalogUnavailable>
}>()("eaden/Catalog") {
  static readonly layerHttp = Layer.effect(
    Catalog,
    Effect.gen(function*() {
      const client = yield* HttpApiClient.make(ShopApi)
      const unavailable = Effect.mapError((error: unknown) =>
        error instanceof CatalogUnavailable
          ? error
          : new CatalogUnavailable({ reason: String(error) })
      )
      return Catalog.of({
        list: ({ collection }) =>
          client.catalog.list({ query: { collection }, headers: {} }).pipe(
            unavailable
          ),
        get: ({ handle }) =>
          client.catalog.get({ params: { handle }, headers: {} }).pipe(
            unavailable
          ),
        recommendations: ({ handle }) =>
          client.catalog.recommendations({ params: { handle }, headers: {} })
            .pipe(unavailable)
      })
    })
  )
}
