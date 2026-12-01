import type { Product, ProductCard } from "#domain/Product"
import { GetProduct } from "#queries/GetProduct"
import { GetRecommendations } from "#queries/GetRecommendations"
import { FaqAccordion, GeneralQuestions } from "#components/FaqAccordion"
import { HealthGuide } from "#components/HealthGuide"
import { Component, Head, UiSchema } from "@effect/ui"
import { Html, HtmlHead } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { AddToCartButton } from "../../components/AddToCartButton.ts"
import { HowItWorks } from "../../components/HowItWorks.ts"
import { askUrl, shopUrl } from "../../routes.ts"
import { RelatedProducts } from "./RelatedProducts.ts"

export const ProductPageMessage = UiSchema.TaggedEnum({
  ToggledDetails: { value: Schema.Array(Schema.String) },
  ToggledQuestions: { value: Schema.Array(Schema.String) }
})

// The open items of the info panel's accordion and of the general FAQ.
export const ProductPageModel = Schema.Struct({
  openDetails: Schema.Array(Schema.String),
  openQuestions: Schema.Array(Schema.String)
})
export type ProductPageModel = typeof ProductPageModel.Type

type H = Html.H<typeof ProductPageMessage.Type>

// Short captions are mono labels centred at the top; a label paired with a
// line puts the line, large, in the middle of the photo. Other long captions
// are large white text at the top of the photo, except every fourth photo
// from the second, which carries it at the bottom with the tagline opposite,
// as in the frames.
const GalleryItem = (
  h: H,
  product: Product,
  image: Product["images"][number],
  index: number
) => {
  const caption = product.galleryCaptions[index] ?? null
  const style = caption === null
    ? null
    : typeof caption !== "string"
    ? "center"
    : caption.length <= 32
    ? "label"
    : index % 4 === 3
    ? "bottom"
    : "top"
  return h.figure.key(`${index}-${image.url}`).class(
    "product-gallery-item",
    index === 0 ? "is-panel" : "is-photo"
  ).children(
    h.img.attrs({
      src: image.url,
      alt: image.alt,
      width: image.width === null ? undefined : String(image.width),
      height: image.height === null ? undefined : String(image.height),
      loading: index === 0 ? "eager" : "lazy",
      fetchpriority: index === 0 ? "high" : undefined
    }),
    caption !== null &&
      h.figcaption.class("product-gallery-caption", `is-${style}`).children(
        typeof caption !== "string"
          ? [
            h.span.class("product-gallery-caption-label mono").children(
              caption.label
            ),
            h.span.class("product-gallery-caption-text").children(caption.text)
          ]
          : style === "label"
          ? h.span.class("mono").children(caption)
          : h.span.class("product-gallery-caption-text").children(caption),
        style === "bottom" && product.tagline !== "" &&
          h.span.class("product-gallery-caption-tag mono").children(
            product.tagline
          )
      )
  )
}

const InfoPanel = (h: H, product: Product, model: ProductPageModel) =>
  h.div.class("product-info").children(
    h.div.class("product-info-inner").children(
      product.rating !== null &&
        h.p.class("product-rating").attr(
          "aria-label",
          `Rated ${product.rating} out of 5`
        ).children(
          h.span.attr("aria-hidden", "true").class("product-rating-stars")
            .children("★★★★★"),
          h.span.attr("aria-hidden", "true").children(
            product.rating.toFixed(1)
          )
        ),
      h.h1.class("product-title mono").children(product.title),
      product.tagline !== "" &&
        h.p.class("product-tagline mono").children(product.tagline),
      product.headline !== "" &&
        h.p.class("product-headline").children(product.headline),
      product.description !== "" &&
        h.p.class("product-description").children(product.description),
      h.div.class("product-actions").children(
        AddToCartButton(h, {
          key: product.handle,
          props: {
            merchandiseId: product.variantId,
            availableForSale: product.availableForSale,
            productTitle: product.title,
            tone: "primary"
          }
        }),
        h.a.attr("href", askUrl(`Tell me about ${product.title}`)).class(
          "button button-quiet button-block product-ask"
        ).children(
          h.span.attr("aria-hidden", "true").class("status-dot"),
          "Ask EADÉN.AI"
        )
      ),
      product.faqs.length > 0 &&
        FaqAccordion(h, {
          key: "details",
          faqs: product.faqs,
          open: model.openDetails,
          onToggled: (value) => ProductPageMessage.ToggledDetails({ value }),
          heading: "h2"
        })
    )
  )

const Results = (h: H, results: NonNullable<Product["results"]>) =>
  h.section.attr("aria-labelledby", "product-results-title").class(
    "product-results"
  ).children(
    h.div.class("product-results-media").children(
      h.img.attrs({
        src: "/images/portrait-freckles.webp",
        alt: "Close-up of a freckled face",
        width: "1515",
        height: "1038",
        loading: "lazy"
      })
    ),
    h.div.class("product-results-body").children(
      h.h2.attr("id", "product-results-title").class(
        "product-results-title mono"
      ).children(results.title),
      h.ul.class("product-results-stats").children(
        results.stats.map((stat) =>
          h.li.key(`${stat.value}-${stat.label}`).class("product-results-stat")
            .children(
              h.p.class("product-results-value").children(stat.value),
              h.p.class("product-results-label").children(stat.label)
            )
        )
      )
    )
  )

const Story = (h: H, story: NonNullable<Product["story"]>) =>
  h.section.attr("aria-labelledby", "product-story-title").class(
    "product-story"
  ).children(
    h.div.class("product-story-body").children(
      h.h2.attr("id", "product-story-title").class("product-story-title mono")
        .children(story.title),
      story.paragraphs.map((paragraph, index) =>
        h.p.key(String(index)).class("product-story-text").children(paragraph)
      )
    ),
    story.image !== null &&
      h.div.class("product-story-media").children(
        h.img.attrs({
          src: story.image.url,
          alt: story.image.alt,
          width: story.image.width === null
            ? undefined
            : String(story.image.width),
          height: story.image.height === null
            ? undefined
            : String(story.image.height),
          loading: "lazy"
        })
      )
  )

const Detail = (
  h: H,
  product: Product,
  recommendations: ReadonlyArray<ProductCard>,
  model: ProductPageModel
) =>
  h.main.class("product-page").children(
    h.div.class("product-hero").children(
      h.div.class("product-gallery").children(
        product.images.length === 0
          ? h.div.class("product-gallery-item is-panel is-empty")
          : product.images.map((image, index) =>
            GalleryItem(h, product, image, index)
          )
      ),
      InfoPanel(h, product, model)
    ),
    product.results !== null && Results(h, product.results),
    product.story !== null && Story(h, product.story),
    h.section.attr("aria-labelledby", "product-how-title").class("product-how")
      .children(
        h.h2.attr("id", "product-how-title").class("product-how-title")
          .children("How does it work?"),
        HowItWorks(h)
      ),
    GeneralQuestions(h, {
      open: model.openQuestions,
      onToggled: (value) => ProductPageMessage.ToggledQuestions({ value })
    }),
    HealthGuide(h),
    recommendations.length > 0 &&
      RelatedProducts(h, { props: { products: recommendations } })
  )

// Whole words up to about the length search results show.
const metaDescription = (product: Product) => {
  const text = [product.headline, product.description]
    .filter((part) => part !== "")
    .join(" ")
  return text.length <= 160
    ? text
    : `${text.slice(0, 157).replace(/\s+\S*$/, "")}…`
}

export const ProductPageNoDeps = Html.component({
  name: "ProductPage",
  props: Schema.Struct({ handle: Schema.String }),
  model: ProductPageModel,
  message: ProductPageMessage,
  queries: {
    product: {
      query: GetProduct,
      args: ({ props }) => ({ handle: props.handle })
    },
    recommendations: {
      query: GetRecommendations,
      args: ({ props }) => ({ handle: props.handle })
    }
  }
}).make({
  // The first of the product's own questions starts open, as in the frames.
  init: () => ({ openDetails: ["details-0"], openQuestions: [] }),
  update: {
    ToggledDetails: ($, { value }) => $.evolve({ openDetails: value }),
    ToggledQuestions: ($, { value }) => $.evolve({ openQuestions: value })
  },
  head: ({ queries }) =>
    AsyncResult.match(queries.product, {
      onInitial: () => [Head.title("Product")],
      onFailure: () => [Head.title("Product unavailable")],
      onSuccess: ({ value: product }) =>
        product === null
          ? [Head.title("Product not found")]
          : [
            Head.title(product.title),
            HtmlHead.meta({
              name: "description",
              content: metaDescription(product)
            })
          ]
    }),
  view: (h, model) =>
    AsyncResult.match(h.queries.product, {
      onInitial: () =>
        h.main.attr("aria-busy", "true").class("product-page product-loading")
          .children(h.p.class("eyebrow").children("Loading…")),
      onFailure: () =>
        h.main.class("not-found").children(
          h.p.class("eyebrow").children("Unavailable"),
          h.h1("We couldn’t load this product."),
          h.p(
            h.a.attr("href", shopUrl()).class("link-underline").children(
              "Shop all"
            )
          )
        ),
      onSuccess: ({ value: product }) =>
        product === null
          ? h.main.class("not-found").children(
            h.p.class("eyebrow").children("Product not found"),
            h.h1("We couldn’t find that product."),
            h.p(
              h.a.attr("href", shopUrl()).class("link-underline").children(
                "Shop all"
              )
            )
          )
          : Detail(
            h,
            product,
            AsyncResult.isSuccess(h.queries.recommendations)
              ? h.queries.recommendations.value
              : [],
            model
          )
    })
})

export const ProductPage = ProductPageNoDeps.pipe(
  Component.provide([GetProduct.layer, GetRecommendations.layer])
)
