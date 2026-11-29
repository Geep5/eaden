import { ProductCard } from "#domain/Product"
import { Command, Component, Mount, Renderer, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Option, Queue, Schema, Stream } from "effect"
import { CollectionCard } from "../../components/ProductCard.ts"

// "You may also like": a row of product cards that scrolls sideways, with
// arrows that page it. The arrows show only while the row overflows, and each
// is disabled at its end of the row. The page renders it only when it has
// recommendations.

const ScrollDirection = Schema.Literals(["back", "forward"])

const RelatedTrack = Html.ref("RelatedTrack", "div")

// Pages the row by its visible width, so the next set of cards slides in.
const ScrollRelatedTrack = Command.make(
  "products/ScrollRelatedTrack",
  { args: { ref: Renderer.Ref, direction: ScrollDirection } },
  ({ direction, ref }) =>
    Effect.map(
      Renderer.Refs.use((refs) => refs.lookup(ref)),
      (node) => {
        if (Option.isSome(node) && node.value instanceof HTMLElement) {
          const track = node.value
          track.scrollBy({
            left: (direction === "forward" ? 1 : -1) * track.clientWidth,
            behavior: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")
                .matches
              ? "auto"
              : "smooth"
          })
        }
        return Component.noop
      }
    )
)

interface ScrollEdges {
  readonly back: boolean
  readonly forward: boolean
}

// Reports whether the row can scroll each way, on mount, on scroll and
// whenever the row or its cards change size.
const TrackScrollEdges = Mount.makeStream(
  "TrackScrollEdges",
  {},
  (track: HTMLElement) =>
    Stream.callback<ScrollEdges>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const report = () => {
            Queue.offerUnsafe(queue, {
              back: track.scrollLeft > 1,
              forward: track.scrollLeft + track.clientWidth <
                track.scrollWidth - 1
            })
          }
          const observer = new ResizeObserver(report)
          observer.observe(track)
          for (const card of Array.from(track.children)) observer.observe(card)
          track.addEventListener("scroll", report, { passive: true })
          report()
          return () => {
            observer.disconnect()
            track.removeEventListener("scroll", report)
          }
        }),
        (stop) => Effect.sync(stop)
      )
    ).pipe(
      Stream.changesWith((a, b) => a.back === b.back && a.forward === b.forward)
    )
)

export const RelatedProductsMessage = UiSchema.TaggedEnum({
  ClickedPrevious: {},
  ClickedNext: {},
  ScrolledTrack: { back: Schema.Boolean, forward: Schema.Boolean }
})

export const RelatedProductsModel = Schema.Struct({
  canScrollBack: Schema.Boolean,
  canScrollForward: Schema.Boolean
})
export type RelatedProductsModel = typeof RelatedProductsModel.Type

export const RelatedProducts = Html.component({
  name: "RelatedProducts",
  props: Schema.Struct({ products: Schema.Array(ProductCard) }),
  model: RelatedProductsModel,
  message: RelatedProductsMessage
}).make({
  init: () => ({ canScrollBack: false, canScrollForward: false }),
  update: {
    ClickedPrevious: ($) =>
      $.run(ScrollRelatedTrack.make({ ref: RelatedTrack, direction: "back" })),
    ClickedNext: ($) =>
      $.run(
        ScrollRelatedTrack.make({ ref: RelatedTrack, direction: "forward" })
      ),
    ScrolledTrack: ($, { back, forward }) =>
      $.evolve({ canScrollBack: back, canScrollForward: forward })
  },
  view: (h, model) => {
    const scrollable = model.canScrollBack || model.canScrollForward
    return h.section.attr("aria-labelledby", "product-related-title").class(
      "product-related"
    ).children(
      h.div.class("product-related-header").children(
        h.h2.attr("id", "product-related-title").class(
          "product-related-title mono"
        ).children("You may also like"),
        scrollable &&
          h.div.class("product-related-arrows").children(
            [
              {
                label: "Previous products",
                enabled: model.canScrollBack,
                message: RelatedProductsMessage.ClickedPrevious(),
                path: "M20 12H4M10 6l-6 6 6 6"
              },
              {
                label: "Next products",
                enabled: model.canScrollForward,
                message: RelatedProductsMessage.ClickedNext(),
                path: "M4 12h16M14 6l6 6-6 6"
              }
            ].map((arrow) =>
              h.button.key(arrow.label).attrs({
                type: "button",
                "aria-label": arrow.label,
                "aria-controls": "product-related-track"
              })
                .prop("disabled", !arrow.enabled)
                .class("product-related-arrow")
                .on("click", arrow.message)
                .children(
                  h.svg.attrs({
                    viewBox: "0 0 24 24",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "1.4",
                    "aria-hidden": "true"
                  }).children(h.path.attr("d", arrow.path))
                )
            )
          )
      ),
      h.div.ref(RelatedTrack).attrs({
        id: "product-related-track",
        role: "region",
        "aria-label": "Recommended products",
        tabindex: "0"
      }).class("product-related-track").onMount(
        TrackScrollEdges().pipe(
          Mount.map(({ back, forward }) =>
            RelatedProductsMessage.ScrolledTrack({ back, forward })
          )
        )
      ).children(h.props.products.map((product) => CollectionCard(h, product)))
    )
  }
})
