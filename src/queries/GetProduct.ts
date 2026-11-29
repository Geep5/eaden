import { CatalogUnavailable, Product } from "#domain/Product"
import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { Catalog } from "../services/Catalog.ts"

// `null` when no product has the handle.
export class GetProduct extends Query.Service<GetProduct>()(
  "catalog/GetProduct",
  {
    args: { handle: Schema.String },
    success: Schema.NullOr(Product),
    error: CatalogUnavailable,
    staleTime: "5 minutes"
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const catalog = yield* Catalog
      return ({ handle }) => catalog.get({ handle })
    })
  )
}
