import { NewsletterUnavailable } from "#domain/Newsletter"
import { Effect, Layer, Schema } from "effect"
import { Newsletter } from "../services/Newsletter.ts"
import { ShopifyAdmin } from "./ShopifyAdmin.ts"

// The Storefront API can't subscribe an email without creating an account,
// so signups go through the Admin API: a customer with email marketing
// consent. Needs the Admin app's `write_customers` scope.

const mutation = `
mutation Subscribe($email: String!) {
  customerCreate(input: {
    email: $email
    emailMarketingConsent: {
      marketingState: SUBSCRIBED
      marketingOptInLevel: SINGLE_OPT_IN
    }
  }) {
    userErrors { field message }
  }
}`

const Data = Schema.Struct({
  customerCreate: Schema.Struct({
    userErrors: Schema.Array(Schema.Struct({ message: Schema.String }))
  })
})

export const layer = Layer.effect(
  Newsletter,
  Effect.gen(function*() {
    const admin = yield* ShopifyAdmin
    if (!admin.enabled) {
      return Newsletter.of({
        subscribe: () =>
          Effect.fail(new NewsletterUnavailable({ reason: "NotConfigured" }))
      })
    }
    return Newsletter.of({
      subscribe: (email) =>
        admin.query(mutation, { email }, Data).pipe(
          Effect.flatMap(({ customerCreate: { userErrors } }) =>
            // An existing customer is already on the list as far as the
            // visitor is concerned.
            userErrors.every((e) => /taken|already/i.test(e.message))
              ? Effect.void
              : Effect.fail(
                new NewsletterUnavailable({ reason: "Failed" })
              )
          ),
          Effect.tapError((error) =>
            Effect.logError("Newsletter signup failed", error)
          ),
          Effect.mapError(() => new NewsletterUnavailable({ reason: "Failed" }))
        )
    })
  })
)
