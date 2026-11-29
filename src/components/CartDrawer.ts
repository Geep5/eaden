import { checkoutUrlFor } from "#domain/Account"
import type { Cart, CartLine } from "#domain/Cart"
import { formatMoney } from "#domain/Product"
import { GetCart } from "#queries/GetCart"
import { UiSchema } from "@effect/ui"
import { Drawer } from "@effect/ui-kit"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { productUrl, shopUrl } from "../routes.ts"
import { CartProvider, CartProviderMessage } from "./CartProvider.ts"

// The mockups have no cart screen, so this drawer follows the product
// page's language: mono caps labels, grey surfaces, one black action.

export const CartDrawerMessage = UiSchema.TaggedEnum({
  RequestedCloseCartDrawer: {},
  ClickedQuantity: { lineId: Schema.String, quantity: Schema.Int }
})
type CartDrawerMessage = typeof CartDrawerMessage.Type

const LineRow = (h: Html.H<CartDrawerMessage>, line: CartLine) =>
  h.li.key(line.id).class("cart-line").children(
    h.a.attr("href", productUrl(line.handle)).class("cart-line-image")
      .children(
        line.image !== null &&
          h.img.attrs({
            src: line.image.url,
            alt: line.image.alt,
            loading: "lazy"
          })
      ),
    h.div.class("cart-line-body").children(
      h.a.attr("href", productUrl(line.handle)).class("cart-line-title")
        .children(line.title),
      line.tagline !== "" &&
        h.p.class("cart-line-tagline mono").children(line.tagline),
      h.div.class("cart-line-actions").children(
        h.div.class("cart-quantity").attr("role", "group").attr(
          "aria-label",
          `Quantity of ${line.title}`
        ).children(
          h.button.attrs({
            type: "button",
            "aria-label": `Remove one ${line.title}`
          }).on(
            "click",
            CartDrawerMessage.ClickedQuantity({
              lineId: line.id,
              quantity: line.quantity - 1
            })
          ).children("−"),
          h.output.children(String(line.quantity)),
          h.button.attrs({
            type: "button",
            "aria-label": `Add one ${line.title}`
          }).on(
            "click",
            CartDrawerMessage.ClickedQuantity({
              lineId: line.id,
              quantity: line.quantity + 1
            })
          ).children("+")
        ),
        h.button.attr("type", "button").class("cart-line-remove").on(
          "click",
          CartDrawerMessage.ClickedQuantity({ lineId: line.id, quantity: 0 })
        ).children("Remove")
      )
    ),
    h.p.class("cart-line-price").children(formatMoney(line.cost))
  )

const Contents = (h: Html.H<CartDrawerMessage>, cart: Cart | null) =>
  cart === null || cart.lines.length === 0
    ? h.div.class("cart-empty").children(
      h.p("Your cart is empty."),
      h.a.attr("href", shopUrl()).class("button button-primary").children(
        "Shop all"
      )
    )
    : [
      h.ul.class("cart-lines").children(
        cart.lines.map((line) => LineRow(h, line))
      ),
      h.div.class("cart-summary").children(
        h.div.class("cart-subtotal").children(
          h.span.class("eyebrow").children("Subtotal"),
          h.span(formatMoney(cart.subtotal))
        ),
        h.p.class("cart-note").children(
          "Shipping and taxes are calculated at checkout. A licensed provider reviews every order."
        ),
        cart.checkoutUrl === null
          ? h.p.class("cart-note").attr("role", "note").children(
            "Checkout opens once the Shopify store is connected."
          )
          // Through the server, which signs a signed-in customer into
          // Shopify's checkout; `_top` makes it a full page load.
          : h.a.attrs({ href: checkoutUrlFor(cart.id), target: "_top" })
            .class("button button-primary button-block")
            .children("Checkout")
      )
    ]

export const CartDrawer = Html.component({
  name: "CartDrawer",
  props: Schema.Struct({
    cartId: Schema.NullOr(Schema.String),
    open: Schema.Boolean
  }),
  model: Schema.Null,
  message: CartDrawerMessage,
  reads: { provider: CartProvider },
  queries: {
    cart: {
      query: GetCart,
      args: ({ props }) =>
        props.cartId === null ? undefined : { id: props.cartId }
    }
  }
}).make({
  init: () => null,
  update: {
    RequestedCloseCartDrawer: ($) =>
      $.send(CartProvider, CartProviderMessage.RequestedCloseCart()),
    ClickedQuantity: ($, { lineId, quantity }) =>
      $.send(
        CartProvider,
        CartProviderMessage.RequestedUpdateCartLine({ lineId, quantity })
      )
  },
  view: (h) =>
    Drawer(h, {
      props: { open: h.props.open, swipeDirection: "right" },
      onEmit: {
        RequestedOpen: () => undefined,
        RequestedClose: () => CartDrawerMessage.RequestedCloseCartDrawer(),
        Settled: () => undefined,
        Snapped: () => undefined
      },
      view: (drawer) =>
        h.div.class("cart-drawer").children(
          drawer.portal(h.dialog.class("cart-dialog"))?.children(
            drawer.backdrop(h.div.class("cart-backdrop")),
            drawer.viewport(h.div.class("cart-viewport")).children(
              drawer.popup(h.div.class("cart-panel")).children(
                h.div.class("cart-heading").children(
                  drawer.title(h.h2.class("eyebrow")).children("Your cart"),
                  drawer.close(h.button.class("cart-close")).children("Close")
                ),
                h.reads.provider.error !== null &&
                  h.p.class("cart-error").attr("role", "alert").children(
                    "We couldn’t update your cart. Please try again."
                  ),
                drawer.content(h.div.class("cart-content")).children(
                  AsyncResult.match(h.queries.cart, {
                    onInitial: () =>
                      h.props.cartId === null
                        ? Contents(h, null)
                        : h.p.class("cart-loading").children(
                          "Loading your cart…"
                        ),
                    onFailure: () =>
                      h.p.class("cart-error").attr("role", "alert").children(
                        "Your cart couldn’t be loaded right now."
                      ),
                    onSuccess: ({ value }) => Contents(h, value)
                  })
                )
              )
            )
          )
        )
    })
})
