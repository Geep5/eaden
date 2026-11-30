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
// title on the home collection cards.
export const ProductCard = Schema.Struct({
  handle: Schema.String,
  title: Schema.String,
  tagline: Schema.String,
  summary: Schema.String,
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

// Editorial content for the product page. In Shopify it is one JSON metafield
// per product, `custom.page`, decoded with this Schema. Every field is
// optional so a product renders with whatever the merchant filled in.
export const ProductPageContent = Schema.Struct({
  headline: Schema.optional(Schema.String),
  tagline: Schema.optional(Schema.String),
  summary: Schema.optional(Schema.String),
  rating: Schema.optional(Schema.Number),
  galleryCaptions: Schema.optional(Schema.Array(Schema.NullOr(Schema.String))),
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
  headline: Schema.String,
  description: Schema.String,
  images: Schema.Array(Image),
  rating: Schema.NullOr(Schema.Number),
  galleryCaptions: Schema.Array(Schema.NullOr(Schema.String)),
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
  { handle: "sleep-nervous-system", label: "Sleep & Nervous System" },
  { handle: "recovery-repair", label: "Recovery & Repair" },
  { handle: "longevity-immunity", label: "Longevity & Immunity" }
] as const satisfies ReadonlyArray<{
  readonly handle: string | null
  readonly label: string
}>

// Labelled vial renders for the products the store sells, standing in until
// Shopify has photos for them. Keyed by Shopify product handle.
const bottleMocks: Readonly<Record<string, string>> = {
  "ghk-cu": "/images/vial-ghk-cu-card.webp",
  wolverine: "/images/vial-wolverine.webp",
  tirzepatide: "/images/vial-tirzepatide.webp",
  epithalon: "/images/vial-epithalon.webp"
}

export const bottleMock = (handle: string, title: string): Image | null => {
  const url = bottleMocks[handle]
  return url === undefined
    ? null
    : { url, alt: `${title} vial`, width: 498, height: 498 }
}

// Cards the home collection shows in "Shop all" until these products are
// published to the storefront. They have no product page and can't be bought.
export const comingSoon: ReadonlyArray<ProductCard> = [
  ["tirzepatide", "Tirzepatide"],
  ["epithalon", "Epithalon"]
].map(([handle, title]) => ({
  handle,
  title,
  tagline: "",
  summary: "",
  price: { amount: "0", currencyCode: "USD" },
  image: bottleMock(handle, title),
  variantId: null,
  availableForSale: false
}))

export class CatalogUnavailable
  extends Schema.TaggedError<CatalogUnavailable>()("CatalogUnavailable", {
    reason: Schema.String
  })
{}
