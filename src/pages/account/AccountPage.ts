import {
  type Account,
  type AccountOrder,
  loginUrl,
  logoutPath
} from "#domain/Account"
import { formatMoney } from "#domain/Product"
import { GetAccount } from "#queries/GetAccount"
import { Component, Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { accountUrl, shopUrl } from "../../routes.ts"

// The mockups have no account screens, so this page follows the product
// page's language: mono caps labels, hairlines, one black action. Sign-in
// itself is Shopify's hosted page (Google or an emailed code).

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric"
})

// Shopify's enum values, e.g. PARTIALLY_REFUNDED, as "Partially refunded".
const statusLabel = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ")

const SignIn = <M>(h: Html.H<M>, failed: boolean) =>
  h.div.class("account-panel").children(
    h.h1.class("account-title").children("Sign in"),
    h.p.class("account-lede").children(
      "Continue with Google or a one-time code sent to your email to see your orders and check out faster."
    ),
    failed &&
      h.p.class("account-notice").attr("role", "alert").children(
        "Sign-in didn’t complete. Please try again."
      ),
    // A full page load: Shopify hosts the sign-in.
    h.a.attrs({ href: loginUrl(accountUrl), target: "_top" })
      .class("button button-primary account-action")
      .children("Continue to sign in")
  )

const OrderRow = <M>(h: Html.H<M>, order: AccountOrder) =>
  h.li.key(order.id).class("account-order").children(
    h.span.class("account-order-name mono").children(order.name),
    h.span.class("account-order-date").children(
      dateFormat.format(new Date(order.processedAt))
    ),
    h.span.class("account-order-status").children(
      statusLabel(order.fulfillmentStatus)
    ),
    h.span.class("account-order-total").children(formatMoney(order.total)),
    h.a.attrs({
      href: order.statusPageUrl,
      target: "_blank",
      rel: "noopener"
    }).class("account-order-link link-underline").children("View")
  )

const SignedIn = <M>(h: Html.H<M>, account: Account) =>
  h.div.class("account-panel").children(
    h.h1.class("account-title").children(
      account.firstName === null ? "Your account" : `Hi, ${account.firstName}`
    ),
    account.email !== null &&
      h.p.class("account-email mono").children(account.email),
    h.section.class("account-orders").attr("aria-labelledby", "account-orders")
      .children(
        h.h2.attr("id", "account-orders").class("eyebrow").children("Orders"),
        account.orders.length === 0
          ? h.div.class("account-empty").children(
            h.p("You haven’t placed an order yet."),
            h.a.attr("href", shopUrl()).class("link-underline").children(
              "Shop all"
            )
          )
          : h.ul.class("account-order-list").children(
            account.orders.map((order) => OrderRow(h, order))
          )
      ),
    // Sign-out is a POST, so a prefetch or a stray link can't sign anyone
    // out; the router leaves POST forms to the browser.
    h.form.attrs({ method: "post", action: logoutPath }).class(
      "account-signout"
    ).children(
      h.button.attr("type", "submit").class("button button-quiet").children(
        "Sign out"
      )
    )
  )

const AccountDetailsNoDeps = Html.component({
  name: "AccountDetails",
  props: Schema.Struct({ signinFailed: Schema.Boolean }),
  model: Schema.Null,
  message: Schema.Never,
  queries: { account: { query: GetAccount, args: () => ({}) } }
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    AsyncResult.match(h.queries.account, {
      onInitial: () =>
        h.p.class("account-loading").attr("aria-busy", "true").children(
          "Loading your account…"
        ),
      onFailure: () =>
        h.p.class("account-notice").attr("role", "alert").children(
          "Your account couldn’t be loaded right now. Please try again shortly."
        ),
      onSuccess: ({ value }) => {
        switch (value._tag) {
          case "SignedIn":
            return SignedIn(h, value.account)
          case "SignedOut":
            return SignIn(h, h.props.signinFailed)
          case "NotConfigured":
            return h.div.class("account-panel").children(
              h.h1.class("account-title").children("Accounts open soon"),
              h.p.class("account-lede").children(
                "You can still shop and check out as a guest."
              )
            )
        }
      }
    })
})

// Only the browser has the session cookie, so the server renders the
// loading state and the browser fetches the account.
const AccountDetails = AccountDetailsNoDeps.pipe(
  Component.provide(GetAccount.layer, { server: false })
)

export const AccountPage = Html.component({
  name: "AccountPage",
  props: Schema.Struct({ signinFailed: Schema.Boolean }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Account")],
  view: (h) =>
    h.main.class("page account-page").children(
      h.p.class("eyebrow").children("Account"),
      AccountDetails(h, { props: { signinFailed: h.props.signinFailed } })
    )
})
