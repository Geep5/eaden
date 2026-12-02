import { GetCart } from "#queries/GetCart"
import { ListProducts } from "#queries/ListProducts"
import { Component, Head, Router, UiSchema } from "@effect/ui"
import { Html, HtmlHead } from "@effect/ui/html"
import { Schema } from "effect"
import { AskConcierge } from "./components/AskConcierge.ts"
import { CartDrawer } from "./components/CartDrawer.ts"
import {
  AddToCart,
  CartProvider,
  UpdateCartLine
} from "./components/CartProvider.ts"
import { SiteFooter } from "./components/SiteFooter.ts"
import { SiteHeader } from "./components/SiteHeader.ts"
import { AccountPage } from "./pages/account/AccountPage.ts"
import { AskPage } from "./pages/ask/AskPage.ts"
import { AskLandingPage } from "./pages/AskLandingPage.ts"
import { HomePage } from "./pages/HomePage.ts"
import { NotFoundPage } from "./pages/NotFoundPage.ts"
import { ProductPage } from "./pages/products/ProductPage.ts"
import { AboutPage } from "./pages/about/AboutPage.ts"
import { SciencePage } from "./pages/science/SciencePage.ts"
import { ShopPage } from "./pages/shop/ShopPage.ts"
import { PrivacyPolicyPage } from "./pages/PrivacyPolicyPage.ts"
import { RefundPolicyPage } from "./pages/RefundPolicyPage.ts"
import { TermsPage } from "./pages/TermsPage.ts"
import { GuideIndexPage, GuidePage } from "./pages/GuidePage.ts"
import { AppRoute, homeUrl } from "./routes.ts"

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute }
})

const Page = (
  h: Html.H<typeof AppMessage.Type>,
  route: AppRoute,
  returnTo: string
) =>
  AppRoute.match(route, {
    Home: (route) => HomePage(h, { key: AppRoute.printPath(route) }),
    Shop: (route) =>
      ShopPage(h, {
        key: AppRoute.printPath(route),
        props: { collection: route.search.collection ?? null }
      }),
    Product: (route) =>
      ProductPage(h, {
        key: AppRoute.printPath(route),
        props: { handle: route.params.handle }
      }),
    About: (route) => AboutPage(h, { key: AppRoute.printPath(route) }),
    Science: (route) => SciencePage(h, { key: AppRoute.printPath(route) }),
    Terms: (route) => TermsPage(h, { key: AppRoute.printPath(route) }),
    RefundPolicy: (route) =>
      RefundPolicyPage(h, { key: AppRoute.printPath(route) }),
    Privacy: (route) =>
      PrivacyPolicyPage(h, { key: AppRoute.printPath(route) }),
    GuideIndex: (route) => GuideIndexPage(h, { key: AppRoute.printPath(route) }),
    Guide: (route) =>
      GuidePage(h, {
        key: AppRoute.printPath(route),
        props: { slug: route.params.slug }
      }),
    AskEaden: (route) =>
      AskLandingPage(h, { key: AppRoute.printPath(route) }),
    Ask: (route) =>
      AskPage(h, {
        key: AppRoute.printPath(route),
        props: { initialPrompt: route.search.q ?? null, closeHref: returnTo }
      }),
    Account: (route) =>
      AccountPage(h, {
        key: AppRoute.printPath(route),
        props: {
          notice: route.search.signin === "failed" ||
              route.search.signin === "sent" || route.search.signin === "admin"
            ? route.search.signin
            : null
        }
      }),
    NotFound: () => NotFoundPage(h)
  })

const returnPath = (route: AppRoute, previous: string) =>
  route._tag === "Ask" ? previous : AppRoute.print(route)

export const AppNoDeps = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  // `returnTo`: the last page visited outside Ask EADÉN's chat, where its
  // close button leads (home when the visit started in the chat).
  model: Schema.Struct({ route: AppRoute, returnTo: Schema.String }),
  message: AppMessage
}).make({
  init: ($) => ({
    route: $.props.route,
    returnTo: returnPath($.props.route, homeUrl)
  }),
  update: {
    ChangedRoute: ({ model }, { route }) => ({
      route,
      returnTo: returnPath(route, model.returnTo)
    })
  },
  subscriptions: ({ model }) => [
    Router.subscription(
      AppRoute,
      model.route,
      (route) => AppMessage.ChangedRoute({ route })
    )
  ],
  head: () => [
    Head.titleTemplate((title) => `${title} | EADÉN`),
    HtmlHead.lang("en"),
    HtmlHead.meta({
      name: "description",
      content:
        "EADÉN Wellness: peptide care from premier U.S. compounding pharmacies, guided by licensed medical providers."
    }),
    HtmlHead.meta({ name: "theme-color", content: "#000000" }),
    // The preview shown when the site is shared in messages and social apps.
    HtmlHead.meta({ property: "og:site_name", content: "EADÉN" }),
    HtmlHead.meta({ property: "og:type", content: "website" }),
    HtmlHead.meta({
      property: "og:image",
      content: "https://eadenwellness.com/images/og-eaden.jpg"
    }),
    HtmlHead.meta({ property: "og:image:width", content: "1200" }),
    HtmlHead.meta({ property: "og:image:height", content: "630" }),
    HtmlHead.meta({ name: "twitter:card", content: "summary_large_image" })
  ],
  view: (h, { route, returnTo }) =>
    CartProvider(h, {
      view: (cart) =>
        // Ask EADÉN is a full-screen conversation with its own close button.
        route._tag === "Ask"
          ? h.div.class("site site-bare").children(
            Page(h, route, returnTo),
            CartDrawer(h, { props: { cartId: cart.cartId, open: cart.open } })
          )
          : h.div.class("site").children(
            h.a.attr("href", "#main").class("skip-link").children(
              "Skip to content"
            ),
            SiteHeader(h, { props: { cartId: cart.cartId } }),
            h.div.attrs({ id: "main", tabindex: "-1" }).class("site-main")
              .children(Page(h, route, returnTo)),
            SiteFooter(h, {}),
            AskConcierge(h),
            CartDrawer(h, { props: { cartId: cart.cartId, open: cart.open } })
          )
    })
})

// The root owns the visitor's cart for the life of the page.
export const App = AppNoDeps.pipe(
  Component.provide([
    AddToCart.layer,
    UpdateCartLine.layer,
    GetCart.layer,
    ListProducts.layer
  ])
)
