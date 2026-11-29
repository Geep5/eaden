import { Config, Context, Effect, Layer, Option, Redacted, Schema } from "effect"
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse
} from "effect/http"

// Server-only client for Shopify's Storefront GraphQL API, authenticated
// with the Headless channel's private token. Never import it from a module
// the browser bundle reaches: the token would ship with it.

export class StorefrontError
  extends Schema.TaggedError<StorefrontError>()("StorefrontError", {
    message: Schema.String
  })
{}

export interface StorefrontConfig {
  readonly storeDomain: string
  readonly privateToken: Redacted.Redacted<string>
  readonly apiVersion: string
}

// `None` when the store isn't connected yet, so the server can fall back to
// the sample catalog and say so.
export const storefrontConfig: Config.Config<Option.Option<StorefrontConfig>> =
  Config.all({
    storeDomain: Config.String("SHOPIFY_STORE_DOMAIN"),
    privateToken: Config.Redacted("SHOPIFY_STOREFRONT_PRIVATE_TOKEN"),
    apiVersion: Config.String("SHOPIFY_API_VERSION").pipe(
      Config.withDefault("2026-10")
    )
  }).pipe(Config.option)

const GraphQLResponse = Schema.Struct({
  data: Schema.optional(Schema.NullOr(Schema.Unknown)),
  errors: Schema.optional(Schema.Array(Schema.Struct({ message: Schema.String })))
})

export class Storefront extends Context.Service<Storefront, {
  query<S extends Schema.Top>(
    document: string,
    variables: Record<string, unknown>,
    data: S,
    buyerIp?: string | undefined
  ): Effect.Effect<S["Type"], StorefrontError, S["DecodingServices"]>
}>()("eaden/Storefront") {
  static readonly make = (config: StorefrontConfig) =>
    Effect.gen(function*() {
      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.filterStatusOk
      )
      const url =
        `https://${config.storeDomain}/api/${config.apiVersion}/graphql.json`
      return Storefront.of({
        query: (document, variables, data, buyerIp) =>
          HttpClientRequest.post(url).pipe(
            HttpClientRequest.setHeader(
              "Shopify-Storefront-Private-Token",
              Redacted.value(config.privateToken)
            ),
            buyerIp === undefined
              ? (request) => request
              : HttpClientRequest.setHeader(
                "Shopify-Storefront-Buyer-IP",
                buyerIp
              ),
            HttpClientRequest.bodyJsonUnsafe({ query: document, variables }),
            client.execute,
            Effect.flatMap(HttpClientResponse.schemaBodyJson(GraphQLResponse)),
            Effect.mapError((error) =>
              new StorefrontError({ message: String(error) })
            ),
            Effect.flatMap((response) =>
              response.errors !== undefined && response.errors.length > 0
                ? Effect.fail(
                  new StorefrontError({
                    message: response.errors.map((e) => e.message).join("; ")
                  })
                )
                : Schema.decodeUnknownEffect(data)(response.data).pipe(
                  Effect.mapError((error) =>
                    new StorefrontError({ message: String(error) })
                  )
                )
            ),
            Effect.withSpan("Storefront.query")
          )
      })
    })

  static readonly layer = (config: StorefrontConfig) =>
    Layer.effect(Storefront, Storefront.make(config)).pipe(
      Layer.provide(FetchHttpClient.layer)
    )
}
