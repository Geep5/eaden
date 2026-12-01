import {
  bottleMock,
  CatalogUnavailable,
  type Image,
  Money,
  type Product,
  type ProductCard,
  ProductPageContent
} from "#domain/Product"
import { Effect, Layer, Option, Schema } from "effect"
import { Catalog } from "../services/Catalog.ts"
import { Storefront } from "./Storefront.ts"

// Shopify's shapes, decoded and then mapped onto the domain types.

export const ShopifyImage = Schema.Struct({
  url: Schema.String,
  altText: Schema.NullOr(Schema.String),
  width: Schema.NullOr(Schema.Number),
  height: Schema.NullOr(Schema.Number)
})

const Metafield = Schema.NullOr(Schema.Struct({ value: Schema.String }))

const ShopifyCard = Schema.Struct({
  handle: Schema.String,
  title: Schema.String,
  availableForSale: Schema.Boolean,
  featuredImage: Schema.NullOr(ShopifyImage),
  priceRange: Schema.Struct({ minVariantPrice: Money }),
  variants: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({ id: Schema.String }))
  }),
  page: Metafield
})

const ShopifyProduct = Schema.Struct({
  ...ShopifyCard.fields,
  description: Schema.String,
  images: Schema.Struct({ nodes: Schema.Array(ShopifyImage) })
})

export const cardFragment = `
fragment Card on Product {
  handle
  title
  availableForSale
  featuredImage { url altText width height }
  priceRange { minVariantPrice { amount currencyCode } }
  variants(first: 1) { nodes { id } }
  page: metafield(namespace: "custom", key: "page") { value }
}`

const listAll = `
query Products {
  products(first: 100, sortKey: BEST_SELLING) { nodes { ...Card } }
}
${cardFragment}`

const listCollection = `
query Collection($handle: String!) {
  collection(handle: $handle) { products(first: 100) { nodes { ...Card } } }
}
${cardFragment}`

const getProduct = `
query Product($handle: String!) {
  product(handle: $handle) {
    ...Card
    description
    images(first: 20) { nodes { url altText width height } }
  }
}
${cardFragment}`

const recommendations = `
query Recommendations($handle: String!) {
  productRecommendations(productHandle: $handle) { ...Card }
}
${cardFragment}`

export const toImage = (
  image: typeof ShopifyImage.Type,
  fallbackAlt: string
): Image => ({
  url: image.url,
  alt: image.altText ?? fallbackAlt,
  width: image.width,
  height: image.height
})

const decodePage = Schema.decodeUnknownOption(
  Schema.fromJsonString(ProductPageContent)
)

// A malformed `custom.page` metafield renders the product without its
// editorial sections rather than failing the page.
export const pageContent = (
  page: typeof Metafield.Type
): ProductPageContent =>
  page === null ? {} : Option.getOrElse(decodePage(page.value), () => ({}))

const toCard = (product: typeof ShopifyCard.Type): ProductCard => {
  const page = pageContent(product.page)
  return {
    handle: product.handle,
    title: product.title,
    tagline: page.tagline ?? "",
    summary: page.summary ?? "",
    highlights: page.highlights ?? [],
    price: product.priceRange.minVariantPrice,
    // Cards show the upright labelled vial, as in the design; the product's
    // own photos lead its page's gallery.
    image: bottleMock(product.handle, product.title) ??
      (product.featuredImage === null
        ? null
        : toImage(product.featuredImage, product.title)),
    variantId: product.variants.nodes[0]?.id ?? null,
    availableForSale: product.availableForSale
  }
}

const toProduct = (product: typeof ShopifyProduct.Type): Product => {
  const page = pageContent(product.page)
  return {
    ...toCard(product),
    headline: page.headline ?? "",
    description: product.description,
    images: product.images.nodes.length === 0
      ? [bottleMock(product.handle, product.title)].filter((
        image
      ): image is Image => image !== null)
      : product.images.nodes.map((image) => toImage(image, product.title)),
    rating: page.rating ?? null,
    galleryCaptions: page.galleryCaptions ?? [],
    faqs: page.faqs ?? [],
    results: page.results ?? null,
    story: page.story === undefined
      ? null
      : { ...page.story, image: page.story.image ?? null }
  }
}

const unavailable = Effect.mapError((error: { readonly message: string }) =>
  new CatalogUnavailable({ reason: error.message })
)

export const layer = Layer.effect(
  Catalog,
  Effect.gen(function*() {
    const storefront = yield* Storefront
    return Catalog.of({
      list: ({ collection, buyerIp }) =>
        collection === undefined
          ? storefront.query(
            listAll,
            {},
            Schema.Struct({
              products: Schema.Struct({ nodes: Schema.Array(ShopifyCard) })
            }),
            buyerIp
          ).pipe(
            Effect.map(({ products }) => products.nodes.map(toCard)),
            unavailable
          )
          : storefront.query(
            listCollection,
            { handle: collection },
            Schema.Struct({
              collection: Schema.NullOr(Schema.Struct({
                products: Schema.Struct({ nodes: Schema.Array(ShopifyCard) })
              }))
            }),
            buyerIp
          ).pipe(
            Effect.map(({ collection }) =>
              collection === null ? [] : collection.products.nodes.map(toCard)
            ),
            unavailable
          ),
      get: ({ handle, buyerIp }) =>
        storefront.query(
          getProduct,
          { handle },
          Schema.Struct({ product: Schema.NullOr(ShopifyProduct) }),
          buyerIp
        ).pipe(
          Effect.map(({ product }) =>
            product === null ? null : toProduct(product)
          ),
          unavailable
        ),
      recommendations: ({ handle, buyerIp }) =>
        storefront.query(
          recommendations,
          { handle },
          Schema.Struct({
            productRecommendations: Schema.NullOr(Schema.Array(ShopifyCard))
          }),
          buyerIp
        ).pipe(
          Effect.map(({ productRecommendations }) =>
            (productRecommendations ?? []).map(toCard)
          ),
          unavailable
        )
    })
  })
)
