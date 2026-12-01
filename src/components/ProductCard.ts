import { formatMoney, type ProductCard as Card } from "#domain/Product"
import type { Html } from "@effect/ui/html"
import { productUrl } from "../routes.ts"
import { AddToCartButton } from "./AddToCartButton.ts"

// The two product cards in the frames. Both need a key in a list: pass the
// product's handle, unique among its siblings.

const Picture = <M>(h: Html.H<M>, product: Card) =>
  product.image === null
    ? h.div.class("product-card-image is-empty")
    : h.img.attrs({
      src: product.image.url,
      alt: product.image.alt,
      loading: "lazy",
      width: product.image.width === null ? undefined : String(product.image.width),
      height: product.image.height === null
        ? undefined
        : String(product.image.height)
    }).class("product-card-image")

// Hovering the image greys it out behind a "Benefits and features" list: the
// product's highlights, or the design's placeholder lines until it has some.
const placeholderBenefits = [
  "Lorem ipsum dolor sit",
  "Consectetur adipiscing",
  "Sed do eiusmod tempor"
] as const

const checkPath = "M3.5 8.5 6.5 11.5 12.5 4.5"

const Benefits = <M>(h: Html.H<M>, product: Card) =>
  h.div.class("product-card-benefits").attr("aria-hidden", "true").children(
    h.p.class("product-card-benefits-title").children("Benefits and features"),
    h.ul.class("mono").children(
      (product.highlights.length > 0
        ? product.highlights
        : placeholderBenefits).map((benefit) =>
          h.li.key(benefit).children(
            h.svg.attrs({
              viewBox: "0 0 16 16",
              fill: "none",
              stroke: "currentColor",
              "stroke-width": "1.4"
            }).children(h.path.attr("d", checkPath)),
            benefit
          )
        )
    )
  )

// Home "Explore our collections": image, name, mono summary, price and a
// grey add-to-cart button under it.
export const CollectionCard = <M>(h: Html.H<M>, product: Card) =>
  h.article.key(product.handle).class("product-card product-card-collection")
    .children(
      h.a.attr("href", productUrl(product.handle)).class("product-card-media")
        .children(Picture(h, product), Benefits(h, product)),
      h.div.class("product-card-body").children(
        h.h3.class("product-card-title").children(
          h.a.attr("href", productUrl(product.handle)).children(product.title)
        ),
        product.summary !== "" &&
          h.p.class("product-card-summary mono").children(product.summary),
        h.p.class("product-card-price").children(formatMoney(product.price))
      ),
      AddToCartButton(h, {
        key: product.handle,
        props: {
          merchandiseId: product.variantId,
          availableForSale: product.availableForSale,
          productTitle: product.title,
          tone: "quiet"
        }
      })
    )

// A collection card for a product not on the storefront yet: same layout,
// no links or price, and a disabled "Coming soon" in place of add to cart.
export const ComingSoonCard = <M>(h: Html.H<M>, product: Card) =>
  h.article.key(product.handle).class("product-card product-card-collection")
    .children(
      h.div.class("product-card-media").children(
        Picture(h, product),
        Benefits(h, product)
      ),
      h.div.class("product-card-body").children(
        h.h3.class("product-card-title").children(product.title)
      ),
      h.button.attrs({ type: "button" }).prop("disabled", true)
        .class("button button-block button-quiet").children("Coming soon")
    )

// Shop grid and "You may also like": the whole grey tile links to the
// product, with the name and tagline left and the price right.
export const ProductTile = <M>(h: Html.H<M>, product: Card) =>
  h.a.key(product.handle).attr("href", productUrl(product.handle)).class(
    "product-card product-card-tile"
  ).children(
    h.div.class("product-card-media").children(Picture(h, product)),
    h.div.class("product-card-footer").children(
      h.div(
        h.h3.class("product-card-title").children(product.title),
        product.tagline !== "" &&
          h.p.class("product-card-tagline mono").children(product.tagline)
      ),
      h.p.class("product-card-price").children(formatMoney(product.price))
    )
  )
