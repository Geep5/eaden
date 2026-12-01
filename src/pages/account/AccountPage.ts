import {
  type Account,
  type AccountOrder,
  authBasePath,
  emailLoginPath,
  googleLoginUrl,
  logoutPath,
  type SignInMethods
} from "#domain/Account"
import { formatMoney } from "#domain/Product"
import { GetAccount } from "#queries/GetAccount"
import { Command, Component, Head, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { accountUrl, shopUrl } from "../../routes.ts"

// The mockups have no account screens, so this page follows the product
// page's language: mono caps labels, hairlines, one black action. Sign-in
// is the site's own (Better Auth): Google, an emailed link, or a passkey.

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric"
})

// Shopify's enum values, e.g. PARTIALLY_REFUNDED, as "Partially refunded".
const statusLabel = (value: string) =>
  value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ")

const Notice = Schema.NullOr(Schema.Literals(["failed", "sent", "admin"]))

const PasskeyStatus = Schema.Literals([
  "Idle",
  "Working",
  "Added",
  "Failed"
])

const AccountMessage = UiSchema.TaggedEnum({
  PressedPasskeySignIn: {},
  PressedAddPasskey: {},
  FinishedPasskey: { status: PasskeyStatus }
})
type AccountMessage = typeof AccountMessage.Type

// Passkeys run in the browser (WebAuthn), through Better Auth's client,
// loaded only when someone presses a passkey button.
const authClient = Effect.promise(async () => {
  const [{ createAuthClient }, { passkeyClient }] = await Promise.all([
    import("better-auth/client"),
    import("@better-auth/passkey/client")
  ])
  return createAuthClient({ basePath: authBasePath, plugins: [passkeyClient()] })
})

class SignInWithPasskey extends Command.Service<SignInWithPasskey>()(
  "account/SignInWithPasskey",
  { args: {}, success: AccountMessage }
) {
  static readonly layer = this.toLayer(Effect.succeed(() =>
    authClient.pipe(
      Effect.flatMap((client) => Effect.promise(() => client.signIn.passkey())),
      Effect.map(({ error }) => {
        if (error !== null) {
          return AccountMessage.FinishedPasskey({ status: "Failed" })
        }
        // A fresh session cookie: load the page again, signed in.
        window.location.assign(accountUrl)
        return AccountMessage.FinishedPasskey({ status: "Working" })
      })
    )
  ))
}

class AddPasskey extends Command.Service<AddPasskey>()(
  "account/AddPasskey",
  { args: {}, success: AccountMessage }
) {
  static readonly layer = this.toLayer(Effect.succeed(() =>
    authClient.pipe(
      Effect.flatMap((client) => Effect.promise(() => client.passkey.addPasskey())),
      Effect.map((result) =>
        AccountMessage.FinishedPasskey({
          status: result === undefined || result.error === null ? "Added" : "Failed"
        })
      )
    )
  ))
}

const SignIn = (
  h: Html.H<AccountMessage>,
  methods: SignInMethods,
  notice: typeof Notice.Type,
  passkey: typeof PasskeyStatus.Type
) =>
  h.div.class("account-panel").children(
    h.h1.class("account-title").children("Sign in"),
    h.p.class("account-lede").children(
      "Sign in to see your orders and check out faster."
    ),
    notice === "failed" &&
      h.p.class("account-notice").attr("role", "alert").children(
        "Sign-in didn’t complete. Please try again."
      ),
    notice === "admin" &&
      h.p.class("account-sent").attr("role", "status").children(
        "Sign in with an admin email to see Ask EADÉN chats, then open /admin/chats again."
      ),
    notice === "sent" &&
      h.p.class("account-sent").attr("role", "status").children(
        "Check your email for a sign-in link. It expires in 10 minutes."
      ),
    methods.google &&
      // A full page load: Google hosts its own sign-in.
      h.a.attrs({ href: googleLoginUrl(accountUrl), target: "_top" })
        .class("button button-primary account-action")
        .children("Continue with Google"),
    methods.email &&
      // A plain POST form: the router leaves it to the browser.
      h.form.attrs({ method: "post", action: emailLoginPath }).class(
        "account-email-form"
      ).children(
        h.input.attrs({ type: "hidden", name: "return_to", value: accountUrl }),
        h.label.attr("for", "account-email").class("eyebrow").children(
          "Or get a sign-in link"
        ),
        h.div.class("account-email-row").children(
          h.input.attrs({
            id: "account-email",
            type: "email",
            name: "email",
            autocomplete: "email webauthn",
            placeholder: "Email address",
            required: ""
          }),
          h.button.attr("type", "submit").class("button button-quiet").children(
            "Email me a link"
          )
        )
      ),
    h.button.attr("type", "button").class("account-passkey link-underline")
      .prop("disabled", passkey === "Working")
      .on("click", AccountMessage.PressedPasskeySignIn())
      .children("Sign in with a passkey"),
    passkey === "Failed" &&
      h.p.class("account-hint").attr("role", "status").children(
        "No passkey signed you in. Use Google or an email link, then add a passkey from your account."
      )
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

const passkeyText: Readonly<Record<typeof PasskeyStatus.Type, string>> = {
  Idle: "Sign in next time with Face ID, Touch ID or your device's screen lock.",
  Working: "Follow your device's prompt…",
  Added: "Passkey added. Next time, choose “Sign in with a passkey”.",
  Failed: "The passkey wasn’t added. Please try again."
}

const SignedIn = (
  h: Html.H<AccountMessage>,
  account: Account,
  passkey: typeof PasskeyStatus.Type
) =>
  h.div.class("account-panel").children(
    h.h1.class("account-title").children(
      account.firstName === null ? "Your account" : `Hi, ${account.firstName}`
    ),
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
    h.section.class("account-passkeys").attr("aria-labelledby", "account-passkeys")
      .children(
        h.h2.attr("id", "account-passkeys").class("eyebrow").children("Passkey"),
        h.p.class("account-hint").attr("role", "status").children(
          passkeyText[passkey]
        ),
        h.button.attr("type", "button").class("button button-quiet")
          .prop("disabled", passkey === "Working")
          .on("click", AccountMessage.PressedAddPasskey())
          .children("Add a passkey")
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
  props: Schema.Struct({ notice: Notice }),
  model: Schema.Struct({ passkey: PasskeyStatus }),
  message: AccountMessage,
  restore: () => ({ passkey: "Idle" as const }),
  queries: { account: { query: GetAccount, args: () => ({}) } }
}).make({
  init: () => ({ passkey: "Idle" }),
  update: {
    PressedPasskeySignIn: ($) =>
      $.model.passkey === "Working"
        ? $.model
        : $.evolve({ passkey: "Working" }).run(SignInWithPasskey.make({})),
    PressedAddPasskey: ($) =>
      $.model.passkey === "Working"
        ? $.model
        : $.evolve({ passkey: "Working" }).run(AddPasskey.make({})),
    FinishedPasskey: ($, { status }) => $.evolve({ passkey: status })
  },
  view: (h, model) =>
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
            return SignedIn(h, value.account, model.passkey)
          case "SignedOut":
            return SignIn(h, value.methods, h.props.notice, model.passkey)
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
  Component.provide(GetAccount.layer, { server: false }),
  Component.provide(SignInWithPasskey.layer),
  Component.provide(AddPasskey.layer)
)

export const AccountPage = Html.component({
  name: "AccountPage",
  props: Schema.Struct({ notice: Notice }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Account")],
  view: (h) =>
    h.main.class("page account-page").children(
      h.p.class("eyebrow").children("Account"),
      AccountDetails(h, { props: { notice: h.props.notice } })
    )
})
