import { Route } from "@effect/ui"
import { Schema } from "effect"

export const AppRoute = Route.union({
  Home: Route.make("/"),
  // `collection` is a Shopify collection handle; absent lists everything.
  Shop: Route.make("/shop", {
    search: { collection: Schema.optional(Schema.String) }
  }),
  Product: Route.make("/products/:handle", {
    params: { handle: Schema.String }
  }),
  About: Route.make("/about"),
  Science: Route.make("/science"),
  Terms: Route.make("/terms"),
  RefundPolicy: Route.make("/subscription-refund-policy"),
  Privacy: Route.make("/privacy"),
  TelehealthConsent: Route.make("/telehealth-consent"),
  GuideIndex: Route.make("/guide"),
  Guide: Route.make("/guide/:slug", { params: { slug: Schema.String } }),
  AskEaden: Route.make("/ask-eaden"),
  // `q` starts the conversation with a prompt picked elsewhere on the site.
  Ask: Route.make("/ask", { search: { q: Schema.optional(Schema.String) } }),
  // `signin=sent` after a sign-in link is emailed, `signin=failed` after a
  // cancelled or rejected sign-in.
  Account: Route.make("/account", {
    search: { signin: Schema.optional(Schema.String) }
  }),
  NotFound: Route.make("/*")
})
export type AppRoute = typeof AppRoute.Type

export const homeUrl = AppRoute.print(AppRoute.Home())
export const scienceUrl = AppRoute.print(AppRoute.Science())
export const aboutUrl = AppRoute.print(AppRoute.About())
export const termsUrl = AppRoute.print(AppRoute.Terms())
export const refundPolicyUrl = AppRoute.print(AppRoute.RefundPolicy())
export const privacyUrl = AppRoute.print(AppRoute.Privacy())
export const telehealthConsentUrl = AppRoute.print(AppRoute.TelehealthConsent())
export const guideIndexUrl = AppRoute.print(AppRoute.GuideIndex())
export const guideUrl = (slug: string) =>
  AppRoute.print(AppRoute.Guide({ params: { slug } }))
export const shopUrl = (collection?: string | null) =>
  AppRoute.print(
    AppRoute.Shop({ search: collection == null ? {} : { collection } })
  )
export const productUrl = (handle: string) =>
  AppRoute.print(AppRoute.Product({ params: { handle } }))
export const askEadenUrl = AppRoute.print(AppRoute.AskEaden())
export const askUrl = (prompt?: string) =>
  AppRoute.print(AppRoute.Ask({ search: prompt === undefined ? {} : { q: prompt } }))
export const accountUrl = AppRoute.print(AppRoute.Account({ search: {} }))
