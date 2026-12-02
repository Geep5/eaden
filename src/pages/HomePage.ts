import { GeneralQuestions } from "#components/FaqAccordion"
import { HealthGuide } from "#components/HealthGuide"
import { CollectionCard } from "#components/ProductCard"
import { collections } from "#domain/Product"
import { ListProducts } from "#queries/ListProducts"
import { Component, Head, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { HomeHero } from "./home/HomeHero.ts"
import {
  AskEaden,
  FocusAreas,
  GhkFeature,
  HowItWorksSection,
  Sourcing,
  WhyPeptides
} from "./home/HomeSections.ts"

export const HomePageModel = Schema.Struct({
  // The collection chip the visitor picked; null is "Shop all".
  collection: Schema.NullOr(Schema.String),
  // The open items of the general questions.
  openQuestions: Schema.Array(Schema.String)
})
export type HomePageModel = typeof HomePageModel.Type

export const HomePageMessage = UiSchema.TaggedEnum({
  ClickedCollectionChip: { collection: Schema.NullOr(Schema.String) },
  ToggledQuestions: { value: Schema.Array(Schema.String) }
})

export const HomePageNoDeps = Html.component({
  name: "HomePage",
  model: HomePageModel,
  message: HomePageMessage,
  queries: {
    products: {
      query: ListProducts,
      args: ({ model }) => ({ collection: model.collection })
    }
  }
}).make({
  init: () => ({ collection: null, openQuestions: [] }),
  update: {
    ClickedCollectionChip: ($, { collection }) => $.evolve({ collection }),
    ToggledQuestions: ($, { value }) => $.evolve({ openQuestions: value })
  },
  head: () => [Head.title("The Future of Health")],
  view: (h, model) =>
    h.main.class("page home").children(
      HomeHero(h, {}),
      WhyPeptides(h),
      GhkFeature(h, {}),
      FocusAreas(h),
      AskEaden(h),
      h.section.class("home-collections").attr(
        "aria-labelledby",
        "home-collections-title"
      ).children(
        h.h2.attr("id", "home-collections-title").class(
          "home-collections-title"
        ).children("Explore our collections"),
        h.ul.class("home-chips").attr("aria-label", "Filter by collection")
          .children(
            collections.map((entry) =>
              h.li.key(entry.handle ?? "all").children(
                h.button.attrs({
                  type: "button",
                  "aria-pressed": String(entry.handle === model.collection)
                }).class(
                  "home-chip mono",
                  entry.handle === model.collection && "is-active"
                ).on(
                  "click",
                  HomePageMessage.ClickedCollectionChip({
                    collection: entry.handle
                  })
                ).children(entry.label)
              )
            )
          ),
        AsyncResult.match(h.queries.products, {
          onInitial: () =>
            h.div.class("home-products is-loading").attr("aria-hidden", "true")
              .children(
                [0, 1, 2, 3].map((slot) =>
                  h.div.key(String(slot)).class("home-products-placeholder")
                )
              ),
          onFailure: () =>
            h.p.class("home-products-note").attr("role", "status").children(
              "Products are unavailable right now. Please try again shortly."
            ),
          onSuccess: ({ value, waiting }) =>
            value.length === 0
              ? h.p.class("home-products-note").attr("role", "status")
                .children("No products in this collection yet.")
              : h.div.class("home-products", waiting && "is-waiting").attrs({
                "aria-busy": String(waiting),
                "aria-label": "Products",
                role: "region",
                tabindex: "0"
              }).children(value.map((product) => CollectionCard(h, product)))
        })
      ),
      Sourcing(h),
      HowItWorksSection(h),
      GeneralQuestions(h, {
        open: model.openQuestions,
        onToggled: (value) => HomePageMessage.ToggledQuestions({ value })
      }),
      HealthGuide(h)
    )
})

export const HomePage = HomePageNoDeps.pipe(
  Component.provide(ListProducts.layer)
)
