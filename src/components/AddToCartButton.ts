import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { CartProvider, CartProviderMessage } from "./CartProvider.ts"

// Adds one of a product variant to the cart and opens the drawer. Pass the
// look with `tone`: the product page's black button or the cards' grey one.

export const AddToCartButtonMessage = UiSchema.TaggedEnum({
  ClickedAddToCart: {}
})

export const AddToCartButton = Html.component({
  name: "AddToCartButton",
  props: Schema.Struct({
    merchandiseId: Schema.NullOr(Schema.String),
    availableForSale: Schema.Boolean,
    productTitle: Schema.String,
    tone: Schema.Literals(["primary", "quiet"])
  }),
  model: Schema.Null,
  message: AddToCartButtonMessage,
  reads: { cart: CartProvider }
}).make({
  init: () => null,
  update: {
    ClickedAddToCart: ($) =>
      $.props.merchandiseId === null
        ? $.model
        : $.send(
          CartProvider,
          CartProviderMessage.RequestedAddToCart({
            merchandiseId: $.props.merchandiseId
          })
        )
  },
  view: (h) => {
    const { merchandiseId, availableForSale, productTitle, tone } = h.props
    const adding = merchandiseId !== null &&
      h.reads.cart.adding === merchandiseId
    const disabled = merchandiseId === null || !availableForSale ||
      h.reads.cart.adding !== null
    return h.button.attrs({
      type: "button",
      // No variant: the product isn't on the storefront yet.
      "aria-label": merchandiseId === null
        ? `${productTitle} is coming soon`
        : availableForSale
        ? `Add ${productTitle} to cart`
        : `${productTitle} is sold out`
    })
      .prop("disabled", disabled)
      .class("button button-block", `button-${tone}`)
      .on("click", AddToCartButtonMessage.ClickedAddToCart())
      .children(
        merchandiseId === null
          ? "Coming soon"
          : !availableForSale
          ? "Sold out"
          : adding
          ? "Adding…"
          : "Add to cart"
      )
  }
})
