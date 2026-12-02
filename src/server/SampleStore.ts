import { type Cart, type CartLine, CartUnavailable } from "#domain/Cart"
import type { Faq, Product } from "#domain/Product"
import { Effect, Layer } from "effect"
import { Carts } from "../services/Carts.ts"
import { Catalog } from "../services/Catalog.ts"

// The store the mockups show, served while Shopify isn't connected. Copy is
// the design's own, placeholder lorem included. Carts live in this process's
// memory and have no checkout URL.

const image = (name: string, alt: string, width: number, height: number) => ({
  url: `/images/${name}.webp`,
  alt,
  width,
  height
})

const lorem = "Lorem ipsum dolor sit amet, consectetur adipiscing elit."

const generalFaqs: ReadonlyArray<Faq> = [
  { question: "What is GHK-Cu (Copper Peptide)?", answer: "GHK-Cu is a naturally occurring copper peptide found in the body that plays a role in tissue repair and regeneration. It supports key processes involved in skin renewal, collagen production, and cellular repair, making it a widely studied peptide in aesthetic and restorative medicine." },
  { question: "What are the benefits?", answer: lorem },
  { question: "Who it’s best for?", answer: lorem }
]

const ghkCu: Product = {
  handle: "ghk-cu",
  title: "GHK-Cu - Copper Peptide",
  tagline: "Gold standard of skincare",
  summary: lorem,
  highlights: [],
  price: { amount: "249.00", currencyCode: "USD" },
  image: image("vial-ghk-cu-card", "GHK-Cu vial", 498, 498),
  variantId: "sample-variant-ghk-cu",
  availableForSale: true,
  headline: "Your reset for skin repair, collagen, and quiet regeneration.",
  description:
    "A regenerative peptide designed to support how your skin rebuilds and restores. GHK-Cu works beneath the surface to promote collagen production, improve elasticity, and support a more resilient, visibly renewed complexion over time.",
  images: [
    image("vial-tilted", "GHK-Cu vial", 1920, 2400),
    image("portrait-hands-on-head", "Portrait with hands resting on head", 1856, 2304),
    image("torso-side", "Side of a torso in warm light", 1440, 1800),
    image("man-hands-on-head-bw", "Man with hands behind his head", 1472, 1070),
    image("flowers", "Yellow flowers under water droplets", 1800, 1350)
  ],
  rating: 4.8,
  galleryCaptions: [
    null,
    null,
    "Restorative medicine",
    "Your reset for skin repair, collagen, and quiet regeneration.",
    "It supports key processes involved in skin renewal, collagen production, and cellular repair."
  ],
  faqs: generalFaqs,
  results: {
    title: "Proven results after 1 month",
    stats: [
      { value: "83%", label: "Showed increased collagen production. Peptide cream showed measurably increased procollagen synthesis" },
      { value: "71%", label: "More collagen density" },
      { value: "95%", label: "Less visible wrinkle volume. In an 8-week trial of 39 women (ages 40–65) compared to a control with wrinkle depth down 32.8%" }
    ]
  },
  story: {
    title: "GHK-Cu",
    paragraphs: [
      "Occurs naturally in your body, signaling skin to repair, produce collagen, and clear damaged tissue — and its levels decline steadily with age. Replacing it topically is less about adding something foreign and more about restoring a signal your skin has simply lost.",
      "Research links it to firmer-looking skin, calmer inflammation, and a stronger antioxidant defense against everyday environmental stress — support that builds with consistent use rather than promising an overnight change."
    ],
    image: image("flowers", "Yellow flowers under water droplets", 1800, 1350)
  }
}

const placeholder = (
  handle: string,
  title: string,
  vial: string
): Product => ({
  ...ghkCu,
  handle,
  title,
  summary: lorem,
  image: image(vial, `${title} vial`, 498, 498),
  variantId: `sample-variant-${handle}`,
  headline: lorem,
  description: lorem,
  images: [image(vial, `${title} vial`, 498, 498)],
  rating: null,
  galleryCaptions: [],
  results: null,
  story: null
})

const products: ReadonlyArray<Product> = [
  ghkCu,
  placeholder("tirzepatide", "Tirzepatide", "vial-tirzepatide-v2"),
  placeholder("epithalon", "Epithalon", "vial-epithalon-v2"),
  placeholder("wolverine", "Wolverine II", "vial-wolverine-v2")
]

const collectionMembers: Readonly<Record<string, ReadonlyArray<string>>> = {
  "skin-beauty": ["ghk-cu"],
  "weight-loss-metabolism": ["tirzepatide"],
  "sleep-nervous-system": ["epithalon"],
  "recovery-repair": ["wolverine", "ghk-cu"],
  "longevity-immunity": ["epithalon"]
}

const toCard = (product: Product) => ({
  handle: product.handle,
  title: product.title,
  tagline: product.tagline,
  headline: product.headline,
  summary: product.summary,
  highlights: product.highlights,
  price: product.price,
  image: product.image,
  variantId: product.variantId,
  availableForSale: product.availableForSale
})

export const catalogLayer = Layer.succeed(Catalog)(Catalog.of({
  list: ({ collection }) =>
    Effect.sync(() =>
      (collection === undefined
        ? products
        : products.filter((product) =>
          (collectionMembers[collection] ?? []).includes(product.handle)
        )).map(toCard)
    ),
  get: ({ handle }) =>
    Effect.sync(() =>
      products.find((product) => product.handle === handle) ?? null
    ),
  recommendations: ({ handle }) =>
    Effect.sync(() =>
      products.filter((product) => product.handle !== handle).map(toCard)
    )
}))

export const cartsLayer = Layer.sync(Carts)(() => {
  const carts = new Map<string, ReadonlyArray<{
    readonly merchandiseId: string
    readonly quantity: number
  }>>()
  const view = (id: string): Cart => {
    const lines: ReadonlyArray<CartLine> = (carts.get(id) ?? []).flatMap(
      ({ merchandiseId, quantity }) => {
        const product = products.find((p) => p.variantId === merchandiseId)
        return product === undefined ? [] : [{
          id: `${id}:${merchandiseId}`,
          quantity,
          merchandiseId,
          handle: product.handle,
          title: product.title,
          tagline: product.tagline,
          image: product.image,
          cost: {
            amount: (Number(product.price.amount) * quantity).toFixed(2),
            currencyCode: product.price.currencyCode
          }
        }]
      }
    )
    return {
      id,
      checkoutUrl: null,
      totalQuantity: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: {
        amount: lines.reduce((sum, line) => sum + Number(line.cost.amount), 0)
          .toFixed(2),
        currencyCode: "USD"
      },
      lines
    }
  }
  const add = (
    id: string,
    lines: ReadonlyArray<{ merchandiseId: string; quantity: number }>
  ) => {
    const next = [...(carts.get(id) ?? [])]
    for (const line of lines) {
      const index = next.findIndex((l) => l.merchandiseId === line.merchandiseId)
      next[index === -1 ? next.length : index] = {
        merchandiseId: line.merchandiseId,
        quantity: (index === -1 ? 0 : next[index]!.quantity) + line.quantity
      }
    }
    carts.set(id, next)
    return view(id)
  }
  const missing = Effect.fail(new CartUnavailable({ reason: "Unknown cart" }))
  return Carts.of({
    get: ({ id }) => Effect.sync(() => carts.has(id) ? view(id) : null),
    create: ({ lines }) => Effect.sync(() => add(crypto.randomUUID(), lines)),
    addLines: ({ id, lines }) =>
      carts.has(id) ? Effect.sync(() => add(id, lines)) : missing,
    updateLines: ({ id, lines }) =>
      carts.has(id)
        ? Effect.sync(() => {
          const quantities = new Map(
            lines.map((line) => [line.id, line.quantity])
          )
          carts.set(
            id,
            (carts.get(id) ?? [])
              .map((line) => ({
                ...line,
                quantity: quantities.get(`${id}:${line.merchandiseId}`) ??
                  line.quantity
              }))
              .filter((line) => line.quantity > 0)
          )
          return view(id)
        })
        : missing
  })
})
