import {
  Config,
  Context,
  Effect,
  Layer,
  Option,
  Redacted,
  Schema,
  SynchronizedRef
} from "effect"
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse
} from "effect/http"

// Server-only client for Shopify's Admin GraphQL API, as the store's custom
// app (Dev Dashboard: client ID and secret). Its access token comes from the
// client-credentials grant, lasts a day and is renewed here before it ends.

export class ShopifyAdminError
  extends Schema.TaggedError<ShopifyAdminError>()("ShopifyAdminError", {
    message: Schema.String
  })
{}

const config = Config.all({
  storeDomain: Config.String("SHOPIFY_STORE_DOMAIN"),
  clientId: Config.String("SHOPIFY_ADMIN_CLIENT_ID"),
  clientSecret: Config.Redacted("SHOPIFY_ADMIN_CLIENT_SECRET"),
  apiVersion: Config.String("SHOPIFY_API_VERSION").pipe(
    Config.withDefault("2026-10")
  )
}).pipe(Config.option)

const TokenResponse = Schema.Struct({
  access_token: Schema.String,
  expires_in: Schema.Number
})

const GraphQLResponse = Schema.Struct({
  data: Schema.optional(Schema.NullOr(Schema.Unknown)),
  errors: Schema.optional(Schema.Array(Schema.Struct({ message: Schema.String })))
})

interface Token {
  readonly value: string
  readonly expiresAt: number
}

export class ShopifyAdmin extends Context.Service<ShopifyAdmin, {
  // False when the app's credentials aren't set; `query` then always fails.
  readonly enabled: boolean
  query<S extends Schema.Top>(
    document: string,
    variables: Record<string, unknown>,
    data: S
  ): Effect.Effect<S["Type"], ShopifyAdminError, S["DecodingServices"]>
}>()("eaden/ShopifyAdmin") {
  static readonly layer = Layer.unwrap(Effect.gen(function*() {
    const settings = yield* config
    if (Option.isNone(settings)) {
      yield* Effect.logWarning(
        "Shopify Admin API is off (newsletter, account orders): set SHOPIFY_STORE_DOMAIN, SHOPIFY_ADMIN_CLIENT_ID and SHOPIFY_ADMIN_CLIENT_SECRET"
      )
      return Layer.succeed(ShopifyAdmin)(ShopifyAdmin.of({
        enabled: false,
        query: () =>
          Effect.fail(new ShopifyAdminError({ message: "Not configured" }))
      }))
    }
    const { storeDomain, clientId, clientSecret, apiVersion } = settings.value
    return Layer.effect(
      ShopifyAdmin,
      Effect.gen(function*() {
        const client = (yield* HttpClient.HttpClient).pipe(
          HttpClient.filterStatusOk
        )
        const failed = Effect.mapError((error: unknown) =>
          new ShopifyAdminError({ message: String(error) })
        )

        const fetchToken = HttpClientRequest.post(
          `https://${storeDomain}/admin/oauth/access_token`
        ).pipe(
          HttpClientRequest.bodyUrlParams({
            grant_type: "client_credentials",
            client_id: clientId,
            client_secret: Redacted.value(clientSecret)
          }),
          client.execute,
          Effect.flatMap(HttpClientResponse.schemaBodyJson(TokenResponse)),
          Effect.map((got): Token => ({
            value: got.access_token,
            expiresAt: Date.now() + got.expires_in * 1000
          })),
          failed
        )

        // One token at a time, renewed five minutes before it expires.
        const cached = yield* SynchronizedRef.make<Token | null>(null)
        const token = SynchronizedRef.modifyEffect(cached, (current) =>
          current !== null && current.expiresAt - 300_000 > Date.now()
            ? Effect.succeed([current.value, current] as const)
            : Effect.map(fetchToken, (fresh) => [fresh.value, fresh] as const))

        const url =
          `https://${storeDomain}/admin/api/${apiVersion}/graphql.json`
        return ShopifyAdmin.of({
          enabled: true,
          query: (document, variables, data) =>
            Effect.gen(function*() {
              const accessToken = yield* token
              const response = yield* HttpClientRequest.post(url).pipe(
                HttpClientRequest.setHeader("X-Shopify-Access-Token", accessToken),
                HttpClientRequest.bodyJsonUnsafe({ query: document, variables }),
                client.execute,
                Effect.flatMap(HttpClientResponse.schemaBodyJson(GraphQLResponse)),
                failed
              )
              if (response.errors !== undefined && response.errors.length > 0) {
                return yield* new ShopifyAdminError({
                  message: response.errors.map((e) => e.message).join("; ")
                })
              }
              return yield* Schema.decodeUnknownEffect(data)(response.data).pipe(
                failed
              )
            }).pipe(Effect.withSpan("ShopifyAdmin.query"))
        })
      })
    ).pipe(Layer.provide(FetchHttpClient.layer))
  }))
}
