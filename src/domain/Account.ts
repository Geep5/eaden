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

export const Account = Schema.Struct({
  firstName: Schema.NullOr(Schema.String),
  lastName: Schema.NullOr(Schema.String),
  email: Schema.NullOr(Schema.String),
  orders: Schema.Array(AccountOrder)
})
export type Account = typeof Account.Type

// What `/api/account` answers for the visitor's session cookie.
// `NotConfigured`: the server has no Customer Account API credentials.
export const AccountState = Schema.TaggedUnion({
  SignedIn: { account: Account },
  SignedOut: {},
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
export const loginPath = "/account/login"
export const logoutPath = "/account/logout"
export const checkoutPath = "/cart/checkout"

export const loginUrl = (returnTo: string) =>
  `${loginPath}?${new URLSearchParams({ return_to: returnTo })}`

export const checkoutUrlFor = (cartId: string) =>
  `${checkoutPath}?${new URLSearchParams({ cart: cartId })}`
