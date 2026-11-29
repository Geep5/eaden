import { collections, type ProductCard as Card } from "#domain/Product"
import { ListProducts } from "#queries/ListProducts"
import { Component, Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { ProductTile } from "../../components/ProductCard.ts"
import { shopUrl } from "../../routes.ts"

// The filter chips land on the grid: the hash makes the Router scroll the
// "Featured products" section into view after the navigation.
const featuredId = "featured"
const chipUrl = (handle: string | null) => `${shopUrl(handle)}#${featuredId}`

// Grey placeholder tiles shaped like the real ones while a first fetch runs.
const Skeletons = <M>(h: Html.H<M>, count: number) =>
  Array.from(
    { length: count },
    (_, index) =>
      h.div.key(`skeleton-${index}`).class("shop-skeleton").attr(
        "aria-hidden",
        "true"
      )
  )

const Status = <M>(h: Html.H<M>, text: string) =>
  h.p.class("shop-status mono").attr("role", "status").children(text)

const Rail = <M>(h: Html.H<M>, products: ReadonlyArray<Card>) =>
  // A focusable region so the keyboard can scroll it with the arrow keys.
  h.div.attrs({
    role: "region",
    "aria-label": "All products, scrolls sideways",
    tabindex: "0"
  }).class("shop-rail").children(products.map((product) => ProductTile(h, product)))

const Chips = <M>(h: Html.H<M>, active: string | null) =>
  h.nav.class("shop-chips").attr("aria-label", "Collections").children(
    collections.map(({ handle, label }) =>
      h.a.key(handle ?? "all").attrs({
        href: chipUrl(handle),
        "aria-current": handle === active ? "page" : undefined
      }).class("shop-chip mono", handle === active && "is-active").children(
        label
      )
    )
  )

export const ShopPageNoDeps = Html.component({
  name: "ShopPage",
  props: Schema.Struct({ collection: Schema.NullOr(Schema.String) }),
  model: Schema.Null,
  message: Schema.Never,
  queries: {
    all: { query: ListProducts, args: () => ({ collection: null }) },
    featured: {
      query: ListProducts,
      args: ({ props }) => ({ collection: props.collection })
    }
  }
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Shop")],
  view: (h) =>
    h.main.class("page shop-page").children(
      h.section.class("shop-section shop-explore").attr(
        "aria-labelledby",
        "shop-explore-title"
      ).children(
        h.h1.attr("id", "shop-explore-title").class("shop-title").children(
          "Explore our collections"
        ),
        AsyncResult.match(h.queries.all, {
          onInitial: () =>
            h.div.class("shop-rail is-loading").attr("aria-busy", "true")
              .children(Skeletons(h, 4)),
          onFailure: () =>
            Status(h, "Our products couldn't be loaded. Please try again shortly."),
          onSuccess: ({ value }) =>
            value.length === 0
              ? Status(h, "No products in this collection yet.")
              : Rail(h, value)
        })
      ),
      h.section.attrs({
        id: featuredId,
        "aria-labelledby": "shop-featured-title"
      }).class("shop-section shop-featured").children(
        h.h2.attr("id", "shop-featured-title").class("shop-title").children(
          "Featured products"
        ),
        Chips(h, h.props.collection),
        AsyncResult.match(h.queries.featured, {
          onInitial: () =>
            h.div.class("shop-grid is-loading").attr("aria-busy", "true")
              .children(Skeletons(h, 3)),
          onFailure: () =>
            Status(h, "Our products couldn't be loaded. Please try again shortly."),
          onSuccess: ({ value, waiting }) =>
            value.length === 0
              ? Status(h, "No products in this collection yet.")
              : h.div.class("shop-grid", waiting && "is-waiting").attr(
                "aria-busy",
                waiting ? "true" : "false"
              ).children(value.map((product) => ProductTile(h, product)))
        })
      )
    )
})

export const ShopPage = ShopPageNoDeps.pipe(
  Component.provide(ListProducts.layer)
)
