import { GetCart } from "#queries/GetCart"
import { Component, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { accountUrl, askEadenUrl, homeUrl, scienceUrl, shopUrl } from "../routes.ts"
import { CartProvider, CartProviderMessage } from "./CartProvider.ts"
import { Logo } from "./Logo.ts"

// The fixed header from every frame: links left, wordmark centred, cart
// right. It is black by default and white over any section marked
// `data-header-tone="light"` (dark photography, black bands).

export const aboutUrl = `${homeUrl}#about`

// Sets `data-tone` on the header from the section under its middle, on
// scroll, resize and page changes. Before it runs (server render, no JS) the
// header falls back to `mix-blend-mode: difference` in CSS.
const TrackHeaderTone = Mount.make(
  "TrackHeaderTone",
  {},
  (node: HTMLElement) =>
    Effect.callback<typeof Component.noop>(() => {
      let frame = 0
      const measure = () => {
        frame = 0
        const under = document
          .elementsFromPoint(window.innerWidth / 2, node.offsetHeight / 2)
          .find((element) => !node.contains(element))
        node.dataset.tone =
          under?.closest<HTMLElement>("[data-header-tone]")?.dataset
            .headerTone ?? "dark"
      }
      const schedule = () => {
        if (frame === 0) frame = window.requestAnimationFrame(measure)
      }
      const pages = new MutationObserver(schedule)
      pages.observe(document.getElementById("main") ?? document.body, {
        childList: true,
        subtree: true
      })
      window.addEventListener("scroll", schedule, { passive: true })
      window.addEventListener("resize", schedule)
      measure()
      return Effect.sync(() => {
        window.cancelAnimationFrame(frame)
        pages.disconnect()
        window.removeEventListener("scroll", schedule)
        window.removeEventListener("resize", schedule)
      })
    })
)

export const SiteHeaderMessage = UiSchema.TaggedEnum({
  ClickedCart: {},
  ToggledMenu: { open: Schema.Boolean },
  ClickedMenuLink: {}
})

export const SiteHeader = Html.component({
  name: "SiteHeader",
  props: Schema.Struct({ cartId: Schema.NullOr(Schema.String) }),
  model: Schema.Struct({ menuOpen: Schema.Boolean }),
  message: SiteHeaderMessage,
  queries: {
    cart: {
      query: GetCart,
      args: ({ props }) =>
        props.cartId === null ? undefined : { id: props.cartId }
    }
  },
  restore: () => ({ menuOpen: false })
}).make({
  init: () => ({ menuOpen: false }),
  update: {
    ClickedCart: ($) =>
      $.evolve({ menuOpen: false }).send(
        CartProvider,
        CartProviderMessage.RequestedOpenCart()
      ),
    ToggledMenu: ($, { open }) => $.evolve({ menuOpen: open }),
    ClickedMenuLink: ($) => $.evolve({ menuOpen: false })
  },
  view: (h, model) => {
    const count = AsyncResult.isSuccess(h.queries.cart)
      ? h.queries.cart.value?.totalQuantity ?? 0
      : 0
    // Account sits by the cart on desktop and in the menu on phones.
    const links = [
      { href: shopUrl(), label: "Shop", menuOnly: false },
      { href: scienceUrl, label: "Science", menuOnly: false },
      { href: aboutUrl, label: "About", menuOnly: false },
      { href: askEadenUrl, label: "Ask EADÉN", menuOnly: false },
      { href: accountUrl, label: "Account", menuOnly: true }
    ]
    return h.header.class("site-header", model.menuOpen && "is-menu-open")
      .onMount(TrackHeaderTone())
      .children(
        h.nav.class("site-nav").attr("aria-label", "Main").children(
          h.button.attrs({
            type: "button",
            "aria-expanded": String(model.menuOpen),
            "aria-controls": "site-menu"
          })
            .class("site-nav-toggle")
            .on(
              "click",
              SiteHeaderMessage.ToggledMenu({ open: !model.menuOpen })
            )
            .children(model.menuOpen ? "Close" : "Menu"),
          h.ul.attr("id", "site-menu").class("site-nav-links").children(
            links.map((link) =>
              h.li.key(link.label).class(link.menuOnly && "site-nav-menu-only")
                .children(
                  h.a.attr("href", link.href)
                    .on("click", SiteHeaderMessage.ClickedMenuLink())
                    .children(link.label)
                )
            )
          )
        ),
        h.a.attrs({ href: homeUrl, "aria-label": "EADÉN home" })
          .class("site-logo")
          .children(Logo(h)),
        h.div.class("site-actions").children(
          h.a.attr("href", accountUrl).class("site-account").children(
            "Account"
          ),
          h.button.attrs({
            type: "button",
            "aria-label": `Cart, ${count} ${count === 1 ? "item" : "items"}`
          })
            .class("site-cart")
            .on("click", SiteHeaderMessage.ClickedCart())
            .children(`Cart (${count})`)
        )
      )
  }
})
