import { NewsletterUnavailable } from "#domain/Newsletter"
import { Config, Effect, Layer, Option, Redacted, Schema } from "effect"
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse
} from "effect/http"
import { Newsletter } from "../services/Newsletter.ts"

// The Storefront API can't subscribe an email without creating an account,
// so signups go through the Admin API: a customer with email marketing
// consent. Needs an Admin API token with `write_customers`.

const config = Config.all({
  storeDomain: Config.String("SHOPIFY_STORE_DOMAIN"),
  adminToken: Config.Redacted("SHOPIFY_ADMIN_TOKEN"),
  apiVersion: Config.String("SHOPIFY_API_VERSION").pipe(
    Config.withDefault("2026-10")
  )
}).pipe(Config.option)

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

const Response = Schema.Struct({
  data: Schema.NullOr(Schema.Struct({
    customerCreate: Schema.Struct({
      userErrors: Schema.Array(Schema.Struct({ message: Schema.String }))
    })
  }))
})

export const layer = Layer.effect(
  Newsletter,
  Effect.gen(function*() {
    const settings = yield* config
    const client = (yield* HttpClient.HttpClient).pipe(
      HttpClient.filterStatusOk
    )
    if (Option.isNone(settings)) {
      yield* Effect.logWarning(
        "Newsletter signup is off: set SHOPIFY_STORE_DOMAIN and SHOPIFY_ADMIN_TOKEN"
      )
      return Newsletter.of({
        subscribe: () =>
          Effect.fail(new NewsletterUnavailable({ reason: "NotConfigured" }))
      })
    }
    const { storeDomain, adminToken, apiVersion } = settings.value
    return Newsletter.of({
      subscribe: (email) =>
        HttpClientRequest.post(
          `https://${storeDomain}/admin/api/${apiVersion}/graphql.json`
        ).pipe(
          HttpClientRequest.setHeader(
            "X-Shopify-Access-Token",
            Redacted.value(adminToken)
          ),
          HttpClientRequest.bodyJsonUnsafe({
            query: mutation,
            variables: { email }
          }),
          client.execute,
          Effect.flatMap(HttpClientResponse.schemaBodyJson(Response)),
          Effect.flatMap(({ data }) => {
            const errors = data?.customerCreate.userErrors ?? []
            // An existing customer is already on the list as far as the
            // visitor is concerned.
            return data !== null &&
                errors.every((e) => /taken|already/i.test(e.message))
              ? Effect.void
              : Effect.fail(new NewsletterUnavailable({ reason: "Failed" }))
          }),
          Effect.tapError((error) =>
            Effect.logError("Newsletter signup failed", error)
          ),
          Effect.mapError(() => new NewsletterUnavailable({ reason: "Failed" }))
        )
    })
  })
).pipe(Layer.provide(FetchHttpClient.layer))
