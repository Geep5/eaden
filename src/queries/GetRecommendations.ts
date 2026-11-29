import { CatalogUnavailable, ProductCard } from "#domain/Product"
import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { Catalog } from "../services/Catalog.ts"

export class GetRecommendations extends Query.Service<GetRecommendations>()(
  "catalog/GetRecommendations",
  {
    args: { handle: Schema.String },
    success: Schema.Array(ProductCard),
    error: CatalogUnavailable,
    staleTime: "5 minutes"
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const catalog = yield* Catalog
      return ({ handle }) => catalog.recommendations({ handle })
    })
  )
}
