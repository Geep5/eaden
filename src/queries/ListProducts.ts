import { CatalogUnavailable, ProductCard } from "#domain/Product"
import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { Catalog } from "../services/Catalog.ts"

// `collection: null` lists every product.
export class ListProducts extends Query.Service<ListProducts>()(
  "catalog/ListProducts",
  {
    args: { collection: Schema.NullOr(Schema.String) },
    success: Schema.Array(ProductCard),
    error: CatalogUnavailable,
    staleTime: "5 minutes"
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const catalog = yield* Catalog
      return ({ collection }) =>
        catalog.list({ collection: collection ?? undefined })
    })
  )
}
