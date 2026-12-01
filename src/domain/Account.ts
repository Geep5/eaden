import { Schema } from "effect"
import { Money } from "./Product.ts"

export const AccountOrder = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  processedAt: Schema.String,
  financialStatus: Schema.NullOr(Schema.String),
  fulfillmentStatus: Schema.String,
  total: Money,
  statusPageUrl: Schema.String
})
export type AccountOrder = typeof AccountOrder.Type

// The signed-in customer: who they are on this site (Better Auth) and, for a
// verified email, their Shopify orders.
export const Account = Schema.Struct({
  firstName: Schema.NullOr(Schema.String),
  email: Schema.String,
  // Can open /admin/chats.
  isAdmin: Schema.Boolean,
  orders: Schema.Array(AccountOrder)
})
export type Account = typeof Account.Type

// The sign-in methods the server has credentials for. Passkeys need no
// setup, but are added after a first sign-in with one of these.
export const SignInMethods = Schema.Struct({
  google: Schema.Boolean,
  email: Schema.Boolean
})
export type SignInMethods = typeof SignInMethods.Type

// What `/api/account` answers for the visitor's session cookie.
// `NotConfigured`: the server has no way to sign anyone in yet.
export const AccountState = Schema.TaggedUnion({
  SignedIn: { account: Account },
  SignedOut: { methods: SignInMethods },
  NotConfigured: {}
})
export type AccountState = typeof AccountState.Type

export class AccountUnavailable
  extends Schema.TaggedError<AccountUnavailable>()("AccountUnavailable", {
    reason: Schema.String
  })
{}

// Server routes outside the page router. Links to them need
// `target="_top"`, or the browser router would treat them as app pages.
// Better Auth's own endpoints live under `authBasePath`.
export const authBasePath = "/api/auth"
export const googleLoginPath = "/account/login/google"
export const emailLoginPath = "/account/login/email"
export const logoutPath = "/account/logout"
export const checkoutPath = "/cart/checkout"

export const googleLoginUrl = (returnTo: string) =>
  `${googleLoginPath}?${new URLSearchParams({ return_to: returnTo })}`

export const checkoutUrlFor = (cartId: string) =>
  `${checkoutPath}?${new URLSearchParams({ cart: cartId })}`
