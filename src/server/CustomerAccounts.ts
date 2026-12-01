import { type Account, AccountState } from "#domain/Account"
import { checkoutPath, loginPath, logoutPath } from "#domain/Account"
import {
  Config,
  Context,
  Effect,
  Layer,
  Option,
  Redacted,
  Schema
} from "effect"
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
  HttpRouter,
  type HttpServerRequest,
  HttpServerResponse
} from "effect/http"
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes
} from "node:crypto"
import { Checkout } from "./Checkout.ts"

// Shopify customer accounts for the headless site (Customer Account API).
// Works with a public client (client ID only) or a confidential one (ID and
// secret); sign-in always uses PKCE. Shopify hosts sign-in: Google, the other
// social providers turned on in the admin, or an emailed code. Tokens never
// reach the browser: they live in an encrypted, http-only session cookie.

const config = Config.all({
  storeDomain: Config.String("SHOPIFY_STORE_DOMAIN"),
  clientId: Config.String("SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID"),
  clientSecret: Config.Redacted("SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET").pipe(Config.option),
  sessionSecret: Config.Redacted("SESSION_SECRET")
}).pipe(Config.option)

type Settings = Option.Option.Value<Config.Success<typeof config>>

const sessionCookie = "eaden_session"
const oauthCookie = "eaden_oauth"
const callbackPath = "/account/callback"
const scope = "openid email customer-account-api:full"
// Refresh tokens outlive access tokens; the cookie lives as long as a
// customer would expect to stay signed in.
const sessionMaxAge = "30 days"

// Session ----------------------------------------------------------------

const Session = Schema.Struct({
  accessToken: Schema.String,
  refreshToken: Schema.String,
  idToken: Schema.String,
  expiresAt: Schema.Number
})
type Session = typeof Session.Type

const PendingLogin = Schema.Struct({
  state: Schema.String,
  nonce: Schema.String,
  verifier: Schema.String,
  returnTo: Schema.String
})

const decodeSession = Schema.decodeUnknownOption(Schema.fromJsonString(Session))
const decodePendingLogin = Schema.decodeUnknownOption(
  Schema.fromJsonString(PendingLogin)
)

// AES-256-GCM with a key derived from SESSION_SECRET: the cookie can't be
// read or altered without it. `open` answers the sealed JSON text.
const sealer = (secret: Redacted.Redacted<string>) => {
  const key = createHash("sha256").update(Redacted.value(secret)).digest()
  return {
    seal: (value: unknown): string => {
      const iv = randomBytes(12)
      const cipher = createCipheriv("aes-256-gcm", key, iv)
      const body = Buffer.concat([
        cipher.update(JSON.stringify(value), "utf8"),
        cipher.final()
      ])
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString(
        "base64url"
      )
    },
    open: (sealed: string | undefined): Option.Option<string> => {
      if (sealed === undefined) return Option.none()
      try {
        const bytes = Buffer.from(sealed, "base64url")
        const decipher = createDecipheriv(
          "aes-256-gcm",
          key,
          bytes.subarray(0, 12)
        )
        decipher.setAuthTag(bytes.subarray(12, 28))
        return Option.some(
          Buffer.concat([
            decipher.update(bytes.subarray(28)),
            decipher.final()
          ]).toString("utf8")
        )
      } catch {
        return Option.none()
      }
    }
  }
}

// OAuth ------------------------------------------------------------------

const Discovery = Schema.Struct({
  authorization_endpoint: Schema.String,
  token_endpoint: Schema.String,
  end_session_endpoint: Schema.String
})

const ApiDiscovery = Schema.Struct({ graphql_api: Schema.String })

const TokenResponse = Schema.Struct({
  access_token: Schema.String,
  expires_in: Schema.Number,
  refresh_token: Schema.String,
  id_token: Schema.optional(Schema.String)
})

const CustomerResponse = Schema.Struct({
  data: Schema.NullOr(Schema.Struct({
    customer: Schema.Struct({
      firstName: Schema.NullOr(Schema.String),
      lastName: Schema.NullOr(Schema.String),
      emailAddress: Schema.NullOr(
        Schema.Struct({ emailAddress: Schema.NullOr(Schema.String) })
      ),
      orders: Schema.Struct({
        nodes: Schema.Array(Schema.Struct({
          id: Schema.String,
          name: Schema.String,
          processedAt: Schema.String,
          financialStatus: Schema.NullOr(Schema.String),
          fulfillmentStatus: Schema.String,
          totalPrice: Schema.Struct({
            amount: Schema.String,
            currencyCode: Schema.String
          }),
          statusPageUrl: Schema.String
        }))
      })
    })
  }))
})

const customerQuery = `
query Account {
  customer {
    firstName
    lastName
    emailAddress { emailAddress }
    orders(first: 20, sortKey: PROCESSED_AT, reverse: true) {
      nodes {
        id
        name
        processedAt
        financialStatus
        fulfillmentStatus
        totalPrice { amount currencyCode }
        statusPageUrl
      }
    }
  }
}`

class SignedOut extends Schema.TaggedError<SignedOut>()("SignedOut", {
  reason: Schema.String
}) {}

const randomToken = () => randomBytes(24).toString("base64url")

// The `nonce` claim of the id_token. It comes straight from Shopify's token
// endpoint over TLS, so its signature isn't checked here.
const nonceOf = (idToken: string): string | undefined => {
  try {
    const payload = JSON.parse(
      Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8")
    )
    return typeof payload.nonce === "string" ? payload.nonce : undefined
  } catch {
    return undefined
  }
}

// Fly terminates TLS and forwards the scheme; the callback must be HTTPS in
// production, which Shopify requires.
const originOf = (request: HttpServerRequest.HttpServerRequest) => {
  const proto = request.headers["x-forwarded-proto"] ?? "http"
  return `${proto}://${request.headers["host"] ?? "localhost"}`
}

// Only same-site paths, so the login can't bounce visitors elsewhere.
const safeReturnTo = (value: string | null) =>
  value !== null && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/account"

const cookieOptions = (request: HttpServerRequest.HttpServerRequest) => ({
  httpOnly: true,
  secure: request.headers["x-forwarded-proto"] === "https",
  sameSite: "lax" as const,
  path: "/"
})

const searchParams = (request: HttpServerRequest.HttpServerRequest) =>
  new URL(request.url, "http://localhost").searchParams

// Service ----------------------------------------------------------------

export class CustomerAccounts extends Context.Service<CustomerAccounts, {
  readonly enabled: boolean
  readonly loginUrl: (
    request: HttpServerRequest.HttpServerRequest,
    returnTo: string
  ) => Effect.Effect<HttpServerResponse.HttpServerResponse, unknown>
  readonly callback: (
    request: HttpServerRequest.HttpServerRequest
  ) => Effect.Effect<HttpServerResponse.HttpServerResponse, unknown>
  readonly logout: (
    request: HttpServerRequest.HttpServerRequest
  ) => Effect.Effect<HttpServerResponse.HttpServerResponse, unknown>
  // A current access token for the request's session, refreshed when it has
  // expired, and the session cookie to send back when it changed.
  readonly token: (
    request: HttpServerRequest.HttpServerRequest
  ) => Effect.Effect<
    { readonly token: string; readonly refreshed: Session | null },
    SignedOut
  >
  readonly account: (token: string) => Effect.Effect<Account, SignedOut>
  readonly withSession: (
    request: HttpServerRequest.HttpServerRequest,
    response: HttpServerResponse.HttpServerResponse,
    session: Session | null
  ) => HttpServerResponse.HttpServerResponse
  readonly clearSession: (
    request: HttpServerRequest.HttpServerRequest,
    response: HttpServerResponse.HttpServerResponse
  ) => HttpServerResponse.HttpServerResponse
}>()("eaden/CustomerAccounts") {
  static readonly make = (settings: Settings) =>
    Effect.gen(function*() {
      const http = (yield* HttpClient.HttpClient).pipe(
        HttpClient.filterStatusOk
      )
      const { seal, open } = sealer(settings.sessionSecret)
      // A confidential client also proves itself with its secret.
      const authenticate = Option.match(settings.clientSecret, {
        onNone: () => (request: HttpClientRequest.HttpClientRequest) => request,
        onSome: (secret) => HttpClientRequest.basicAuth(settings.clientId, Redacted.value(secret))
      })

      const fetchJson = <S extends Schema.Top>(url: string, schema: S) =>
        http.get(url).pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(schema))
        )

      // Shopify's endpoints, looked up once and kept.
      const endpoints = yield* Effect.cached(
        Effect.all({
          oauth: fetchJson(
            `https://${settings.storeDomain}/.well-known/openid-configuration`,
            Discovery
          ),
          api: fetchJson(
            `https://${settings.storeDomain}/.well-known/customer-account-api`,
            ApiDiscovery
          )
        })
      )

      const tokenRequest = (
        origin: string,
        params: Record<string, string>
      ) =>
        Effect.gen(function*() {
          const { oauth } = yield* endpoints
          return yield* HttpClientRequest.post(oauth.token_endpoint).pipe(
            authenticate,
            HttpClientRequest.setHeaders({
              origin,
              "user-agent": "EADEN storefront"
            }),
            HttpClientRequest.bodyUrlParams({
              client_id: settings.clientId,
              ...params
            }),
            http.execute,
            Effect.flatMap(HttpClientResponse.schemaBodyJson(TokenResponse))
          )
        })

      const withSession = (
        request: HttpServerRequest.HttpServerRequest,
        response: HttpServerResponse.HttpServerResponse,
        session: Session | null
      ) =>
        session === null
          ? response
          : HttpServerResponse.setCookieUnsafe(
            response,
            sessionCookie,
            seal(session),
            { ...cookieOptions(request), maxAge: sessionMaxAge }
          )

      const clearSession = (
        request: HttpServerRequest.HttpServerRequest,
        response: HttpServerResponse.HttpServerResponse
      ) =>
        HttpServerResponse.expireCookieUnsafe(
          response,
          sessionCookie,
          cookieOptions(request)
        )

      return CustomerAccounts.of({
        enabled: true,
        withSession,
        clearSession,

        loginUrl: (request, returnTo) =>
          Effect.gen(function*() {
            const { oauth } = yield* endpoints
            const pending = {
              state: randomToken(),
              nonce: randomToken(),
              verifier: randomBytes(32).toString("base64url"),
              returnTo
            }
            const url = new URL(oauth.authorization_endpoint)
            url.search = new URLSearchParams({
              client_id: settings.clientId,
              scope,
              response_type: "code",
              redirect_uri: originOf(request) + callbackPath,
              state: pending.state,
              nonce: pending.nonce,
              code_challenge: createHash("sha256").update(pending.verifier).digest("base64url"),
              code_challenge_method: "S256"
            }).toString()
            return HttpServerResponse.setCookieUnsafe(
              HttpServerResponse.redirect(url, { status: 303 }),
              oauthCookie,
              seal(pending),
              { ...cookieOptions(request), maxAge: "10 minutes" }
            )
          }),

        callback: (request) =>
          Effect.gen(function*() {
            const params = searchParams(request)
            const pending = Option.flatMap(
              open(request.cookies[oauthCookie]),
              decodePendingLogin
            )
            const code = params.get("code")
            const finish = (location: string) =>
              HttpServerResponse.expireCookieUnsafe(
                HttpServerResponse.redirect(location, { status: 303 }),
                oauthCookie,
                cookieOptions(request)
              )
            // Cancelled at Shopify, an expired attempt, or a forged callback.
            if (
              Option.isNone(pending) || code === null ||
              params.get("state") !== pending.value.state
            ) {
              return finish("/account?signin=failed")
            }
            const origin = originOf(request)
            const tokens = yield* tokenRequest(origin, {
              grant_type: "authorization_code",
              code,
              redirect_uri: origin + callbackPath,
              code_verifier: pending.value.verifier
            })
            if (
              tokens.id_token === undefined ||
              nonceOf(tokens.id_token) !== pending.value.nonce
            ) {
              return finish("/account?signin=failed")
            }
            return withSession(request, finish(pending.value.returnTo), {
              accessToken: tokens.access_token,
              refreshToken: tokens.refresh_token,
              idToken: tokens.id_token,
              expiresAt: Date.now() + tokens.expires_in * 1000
            })
          }),

        logout: (request) =>
          Effect.gen(function*() {
            const session = Option.flatMap(
              open(request.cookies[sessionCookie]),
              decodeSession
            )
            if (Option.isNone(session)) {
              return HttpServerResponse.redirect("/", { status: 303 })
            }
            const { oauth } = yield* endpoints
            const url = new URL(oauth.end_session_endpoint)
            url.search = new URLSearchParams({
              id_token_hint: session.value.idToken,
              post_logout_redirect_uri: originOf(request) + "/"
            }).toString()
            return clearSession(
              request,
              HttpServerResponse.redirect(url, { status: 303 })
            )
          }),

        token: (request) =>
          Effect.gen(function*() {
            const session = Option.flatMap(
              open(request.cookies[sessionCookie]),
              decodeSession
            )
            if (Option.isNone(session)) {
              return yield* new SignedOut({ reason: "No session" })
            }
            // A minute of slack so the token doesn't expire mid-request.
            if (session.value.expiresAt - 60_000 > Date.now()) {
              return { token: session.value.accessToken, refreshed: null }
            }
            const tokens = yield* tokenRequest(originOf(request), {
              grant_type: "refresh_token",
              refresh_token: session.value.refreshToken
            }).pipe(
              Effect.mapError(() => new SignedOut({ reason: "Refresh failed" }))
            )
            const refreshed: Session = {
              accessToken: tokens.access_token,
              refreshToken: tokens.refresh_token,
              idToken: tokens.id_token ?? session.value.idToken,
              expiresAt: Date.now() + tokens.expires_in * 1000
            }
            return { token: refreshed.accessToken, refreshed }
          }),

        account: (token) =>
          Effect.gen(function*() {
            const { api } = yield* endpoints
            const { data } = yield* HttpClientRequest.post(api.graphql_api)
              .pipe(
                HttpClientRequest.setHeaders({
                  authorization: token,
                  "user-agent": "EADEN storefront"
                }),
                HttpClientRequest.bodyJsonUnsafe({ query: customerQuery }),
                http.execute,
                Effect.flatMap(
                  HttpClientResponse.schemaBodyJson(CustomerResponse)
                )
              )
            if (data === null) {
              return yield* new SignedOut({ reason: "No customer" })
            }
            const { customer } = data
            return {
              firstName: customer.firstName,
              lastName: customer.lastName,
              email: customer.emailAddress?.emailAddress ?? null,
              orders: customer.orders.nodes.map((order) => ({
                id: order.id,
                name: order.name,
                processedAt: order.processedAt,
                financialStatus: order.financialStatus,
                fulfillmentStatus: order.fulfillmentStatus,
                total: order.totalPrice,
                statusPageUrl: order.statusPageUrl
              }))
            }
          }).pipe(
            Effect.catchCause((cause) =>
              Effect.logWarning("Customer Account API request failed", cause)
                .pipe(
                  Effect.andThen(
                    Effect.fail(new SignedOut({ reason: "Account unavailable" }))
                  )
                )
            )
          )
      })
    })

  static readonly layer = Layer.unwrap(Effect.gen(function*() {
    const settings = yield* config
    if (Option.isNone(settings)) {
      yield* Effect.logWarning(
        "Customer accounts are off: set SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID, SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET and SESSION_SECRET"
      )
      const off = () => Effect.die("Customer accounts are not configured")
      return Layer.succeed(CustomerAccounts)(CustomerAccounts.of({
        enabled: false,
        loginUrl: off,
        callback: off,
        logout: off,
        token: () => Effect.fail(new SignedOut({ reason: "Not configured" })),
        account: () => Effect.fail(new SignedOut({ reason: "Not configured" })),
        withSession: (_, response) => response,
        clearSession: (_, response) => response
      }))
    }
    return Layer.effect(CustomerAccounts, CustomerAccounts.make(settings.value))
  })).pipe(Layer.provide(FetchHttpClient.layer))
}

// Routes -----------------------------------------------------------------

const noStore = { "cache-control": "no-store" }

const json = (state: AccountState) =>
  HttpServerResponse.jsonUnsafe(Schema.encodeSync(AccountState)(state), {
    headers: noStore
  })

const failedSignIn = (cause: unknown) =>
  Effect.logError("Customer account sign-in failed", cause).pipe(
    Effect.as(HttpServerResponse.redirect("/account?signin=failed", {
      status: 303
    }))
  )

// Services are read once when the routes register; route handlers only see
// what the request carries.
export const CustomerAccountRoutes = HttpRouter.use((router) =>
  Effect.gen(function*() {
    const accounts = yield* CustomerAccounts
    const checkout = yield* Checkout

    yield* router.add("GET", loginPath, (request) =>
      (accounts.enabled
        ? accounts.loginUrl(
          request,
          safeReturnTo(searchParams(request).get("return_to"))
        )
        : Effect.succeed(
          HttpServerResponse.redirect("/account", { status: 303 })
        )).pipe(Effect.catch(failedSignIn)))

    yield* router.add("GET", callbackPath, (request) =>
      (accounts.enabled
        ? accounts.callback(request)
        : Effect.succeed(
          HttpServerResponse.redirect("/account", { status: 303 })
        )).pipe(Effect.catch(failedSignIn)))

    yield* router.add("POST", logoutPath, (request) =>
      (accounts.enabled
        ? accounts.logout(request)
        : Effect.succeed(HttpServerResponse.redirect("/", { status: 303 })))
        .pipe(
          Effect.catch((cause) =>
            Effect.logError("Sign-out failed", cause).pipe(
              Effect.as(HttpServerResponse.redirect("/", { status: 303 }))
            )
          )
        ))

    yield* router.add("GET", "/api/account", (request) =>
      !accounts.enabled
        ? Effect.succeed(json(AccountState.cases.NotConfigured.make({})))
        : accounts.token(request).pipe(
          Effect.flatMap(({ token, refreshed }) =>
            accounts.account(token).pipe(
              Effect.map((account) =>
                accounts.withSession(
                  request,
                  json(AccountState.cases.SignedIn.make({ account })),
                  refreshed
                )
              )
            )
          ),
          Effect.catchTag("SignedOut", () =>
            Effect.succeed(
              accounts.clearSession(
                request,
                json(AccountState.cases.SignedOut.make({}))
              )
            ))
        ))

    // The cart drawer's Checkout button. A signed-in customer's token goes
    // on the cart first, so checkout opens signed in.
    yield* router.add("GET", checkoutPath, (request) =>
      Effect.gen(function*() {
        const cartId = searchParams(request).get("cart")
        if (cartId === null) {
          return HttpServerResponse.redirect("/", { status: 303 })
        }
        const session = yield* Effect.option(accounts.token(request))
        const url = yield* checkout.url({
          cartId,
          customerAccessToken: Option.match(session, {
            onNone: () => null,
            onSome: ({ token }) => token
          }),
          buyerIp: request.headers["fly-client-ip"]
        })
        return accounts.withSession(
          request,
          HttpServerResponse.redirect(url ?? "/", { status: 303 }),
          Option.match(session, {
            onNone: () => null,
            onSome: ({ refreshed }) => refreshed
          })
        )
      }).pipe(
        Effect.catch((cause) =>
          Effect.logError("Checkout redirect failed", cause).pipe(
            Effect.as(HttpServerResponse.redirect("/", { status: 303 }))
          )
        )
      ))
  })
)
