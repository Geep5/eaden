import { Schema } from "effect"

export const Money = Schema.Struct({
  amount: Schema.String,
  currencyCode: Schema.String
})
export type Money = typeof Money.Type

export const formatMoney = (money: Money): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: money.currencyCode
  }).format(Number(money.amount))

export const Image = Schema.Struct({
  url: Schema.String,
  alt: Schema.String,
  width: Schema.NullOr(Schema.Number),
  height: Schema.NullOr(Schema.Number)
})
export type Image = typeof Image.Type

// What a product grid needs. `summary` is the short mono-caps line under the
// title on the home collection cards; `highlights` are the short lines the
// collection card's hover overlay lists under "Benefits and features".
export const ProductCard = Schema.Struct({
  handle: Schema.String,
  title: Schema.String,
  tagline: Schema.String,
  headline: Schema.String,
  summary: Schema.String,
  highlights: Schema.Array(Schema.String),
  price: Money,
  image: Schema.NullOr(Image),
  variantId: Schema.NullOr(Schema.String),
  availableForSale: Schema.Boolean
})
export type ProductCard = typeof ProductCard.Type

export const Faq = Schema.Struct({
  question: Schema.String,
  answer: Schema.String
})
export type Faq = typeof Faq.Type

export const Stat = Schema.Struct({
  value: Schema.String,
  label: Schema.String
})
export type Stat = typeof Stat.Type

// A photo's caption in the product gallery: a line of text, or a small label
// at the top with a large line centred on the photo.
export const GalleryCaption = Schema.Union([
  Schema.String,
  Schema.Struct({ label: Schema.String, text: Schema.String })
])
export type GalleryCaption = typeof GalleryCaption.Type

// Editorial content for the product page. In Shopify it is one JSON metafield
// per product, `custom.page`, decoded with this Schema. Every field is
// optional so a product renders with whatever the merchant filled in.
export const ProductPageContent = Schema.Struct({
  headline: Schema.optional(Schema.String),
  tagline: Schema.optional(Schema.String),
  summary: Schema.optional(Schema.String),
  highlights: Schema.optional(Schema.Array(Schema.String)),
  rating: Schema.optional(Schema.Number),
  galleryCaptions: Schema.optional(Schema.Array(Schema.NullOr(GalleryCaption))),
  faqs: Schema.optional(Schema.Array(Faq)),
  results: Schema.optional(Schema.Struct({
    title: Schema.String,
    stats: Schema.Array(Stat)
  })),
  story: Schema.optional(Schema.Struct({
    title: Schema.String,
    paragraphs: Schema.Array(Schema.String),
    image: Schema.optional(Image)
  }))
})
export type ProductPageContent = typeof ProductPageContent.Type

export const Product = Schema.Struct({
  ...ProductCard.fields,
  description: Schema.String,
  images: Schema.Array(Image),
  rating: Schema.NullOr(Schema.Number),
  galleryCaptions: Schema.Array(Schema.NullOr(GalleryCaption)),
  faqs: Schema.Array(Faq),
  results: Schema.NullOr(Schema.Struct({
    title: Schema.String,
    stats: Schema.Array(Stat)
  })),
  story: Schema.NullOr(Schema.Struct({
    title: Schema.String,
    paragraphs: Schema.Array(Schema.String),
    image: Schema.NullOr(Image)
  }))
})
export type Product = typeof Product.Type

// The collection filters from the design. Each `handle` is a Shopify
// collection handle; `null` lists every product.
export const collections = [
  { handle: null, label: "Shop all" },
  { handle: "skin-beauty", label: "Skin & Beauty" },
  { handle: "weight-loss-metabolism", label: "Weight Loss & Metabolism" },
  { handle: "recovery-repair", label: "Recovery & Repair" },
  { handle: "longevity-immunity", label: "Longevity & Immunity" }
] as const satisfies ReadonlyArray<{
  readonly handle: string | null
  readonly label: string
}>

// The launch products, the only ones the site shows, each with its patient
// intake on Rimo (the "Rimo URLs" column of the EADÉN Wellness Product
// Catalog sheet). "Get Started" opens the intake in place of a cart. Keyed by
// Shopify product handle, in display order.
export const intakeUrls: Readonly<Record<string, string>> = {
  tirzepatide: "https://join.eadenwellness.com/intake/wm-zomm0c",
  nad: "https://join.eadenwellness.com/intake/na-mszm05",
  "bpc-157": "https://join.eadenwellness.com/intake/bp-kfa008",
  "ghk-cu": "https://join.eadenwellness.com/intake/gh-e7c62a"
}

export const isLaunchProduct = (handle: string): boolean =>
  Object.hasOwn(intakeUrls, handle)

// Labelled bottle renders (vials; an airless pump for the cream) for the
// launch products, standing in until Shopify has photos for them. Keyed by
// Shopify product handle.
const bottleMocks: Readonly<Record<string, string>> = {
  "ghk-cu": "/images/cream-ghk-cu-v6.webp",
  tirzepatide: "/images/vial-tirzepatide-v2.webp",
  nad: "/images/vial-nad-v2.webp",
  "bpc-157": "/images/vial-bpc-157-v2.webp"
}

export const bottleMock = (handle: string, title: string): Image | null => {
  const url = bottleMocks[handle]
  return url === undefined
    ? null
    : { url, alt: `${title} bottle`, width: 498, height: 498 }
}

export class CatalogUnavailable
  extends Schema.TaggedError<CatalogUnavailable>()("CatalogUnavailable", {
    reason: Schema.String
  })
{}
