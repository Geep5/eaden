import {
  type Account,
  type AccountOrder,
  AccountState,
  authBasePath,
  checkoutPath,
  emailLoginPath,
  googleLoginPath,
  logoutPath,
  type SignInMethods
} from "#domain/Account"
import { passkey } from "@better-auth/passkey"
import { betterAuth, type BetterAuthOptions } from "better-auth"
import { getMigrations } from "better-auth/db/migration"
import { magicLink } from "better-auth/plugins/magic-link"
import { Config, Context, Effect, Layer, Option, Redacted, Schema } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse, UrlParams } from "effect/http"
import type { DatabaseSync } from "node:sqlite"
import { Analytics } from "./Analytics.ts"
import { Checkout } from "./Checkout.ts"
import { ShopifyAdmin } from "./ShopifyAdmin.ts"
import { SiteDatabase } from "./SiteDatabase.ts"

// Site accounts with Better Auth: Google, an emailed sign-in link (Resend),
// and passkeys added after a first sign-in. Users and sessions live in the
// site database (a Fly volume in production). Shopify stays the store: a
// signed-in customer's *verified* email finds their Shopify customer, whose
// orders the account page shows, and prefills checkout.

const config = Config.all({
  secret: Config.Redacted("SESSION_SECRET"),
  hosts: Config.String("AUTH_HOSTS").pipe(
    Config.withDefault(
      "eadenwellness.com,www.eadenwellness.com,eaden.fly.dev,localhost:5173"
    )
  ),
  passkeyRpId: Config.String("PASSKEY_RP_ID").pipe(
    Config.withDefault("eadenwellness.com")
  ),
  google: Config.all({
    clientId: Config.String("GOOGLE_CLIENT_ID"),
    clientSecret: Config.Redacted("GOOGLE_CLIENT_SECRET")
  }).pipe(Config.option),
  resend: Config.all({
    apiKey: Config.Redacted("RESEND_API_KEY"),
    from: Config.String("AUTH_EMAIL_FROM").pipe(
      Config.withDefault("EADÉN <hello@eadenwellness.com>")
    )
  }).pipe(Config.option)
}).pipe(Config.option)

type Settings = Option.Option.Value<Config.Success<typeof config>>

const signInEmail = (url: string) => `
<div style="font-family: Helvetica, Arial, sans-serif; color: #111; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
  <p style="font-size: 20px; letter-spacing: 0.2em; margin: 0 0 32px;">EADÉN</p>
  <p style="font-size: 16px; line-height: 1.5; margin: 0 0 24px;">Tap the button to sign in to your EADÉN account. The link works once and expires in 10 minutes.</p>
  <a href="${url}" style="display: inline-block; background: #111; color: #fff; text-decoration: none; padding: 14px 28px; font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase;">Sign in</a>
  <p style="font-size: 13px; line-height: 1.5; color: #666; margin: 32px 0 0;">If you didn't ask to sign in, you can ignore this email.</p>
</div>`

const sendWithResend = (
  resend: Option.Option.Value<Settings["resend"]>,
  to: string,
  url: string
) =>
  fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${Redacted.value(resend.apiKey)}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      from: resend.from,
      to,
      subject: "Your EADÉN sign-in link",
      html: signInEmail(url),
      text: `Sign in to EADÉN: ${url}\n\nThe link works once and expires in 10 minutes.`
    })
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error(`Resend ${response.status}: ${await response.text()}`)
    }
  })

const makeAuth = (settings: Settings, database: DatabaseSync) => {
  const options = {
    secret: Redacted.value(settings.secret),
    database,
    basePath: authBasePath,
    baseURL: {
      allowedHosts: settings.hosts.split(",").map((host) => host.trim()),
      protocol: "auto"
    },
    // Fly's proxy terminates TLS and says so in x-forwarded-proto.
    advanced: { trustedProxyHeaders: true },
    account: {
      // Someone who signed in by email can later use Google for the same
      // address (Google verifies its emails).
      accountLinking: { enabled: true, trustedProviders: ["google"] }
    },
    socialProviders: Option.match(settings.google, {
      onNone: () => ({}),
      onSome: (google) => ({
        google: {
          clientId: google.clientId,
          clientSecret: Redacted.value(google.clientSecret),
          prompt: "select_account" as const
        }
      })
    }),
    plugins: [
      passkey({
        rpID: settings.passkeyRpId,
        rpName: "EADÉN",
        origin: [
          `https://${settings.passkeyRpId}`,
          `https://www.${settings.passkeyRpId}`
        ]
      }),
      ...Option.match(settings.resend, {
        onNone: () => [],
        onSome: (resend) => [
          magicLink({
            expiresIn: 600,
            sendMagicLink: ({ email, url }) => sendWithResend(resend, email, url)
          })
        ]
      })
    ]
  } satisfies BetterAuthOptions
  return { auth: betterAuth(options), options }
}

type Auth = ReturnType<typeof makeAuth>["auth"]

export interface SessionUser {
  readonly email: string
  readonly emailVerified: boolean
  readonly name: string
}

export class SiteAuth extends Context.Service<SiteAuth, {
  readonly methods: SignInMethods
  readonly auth: Auth | null
  // The signed-in user for a request's session cookie, or null.
  currentUser(
    request: HttpServerRequest.HttpServerRequest
  ): Effect.Effect<SessionUser | null>
  // The user when their verified email is in ADMIN_EMAILS or at
  // @eadenwellness.com.
  isAdmin(user: SessionUser): boolean
  currentAdmin(
    request: HttpServerRequest.HttpServerRequest
  ): Effect.Effect<SessionUser | null>
}>()("eaden/SiteAuth") {
  static readonly layer = Layer.effect(
    SiteAuth,
    Effect.gen(function*() {
      const settings = yield* config
      const database = yield* SiteDatabase
      const admins = new Set(
        (yield* Config.String("ADMIN_EMAILS").pipe(
          Config.withDefault("grantgfarwell@gmail.com,kimbelefarwell@gmail.com")
        )).split(",").map((email) => email.trim().toLowerCase())
      )
      const off = SiteAuth.of({
        methods: { google: false, email: false },
        auth: null,
        currentUser: () => Effect.succeed(null),
        isAdmin: () => false,
        currentAdmin: () => Effect.succeed(null)
      })
      if (Option.isNone(settings)) {
        yield* Effect.logWarning("Accounts are off: set SESSION_SECRET")
        return off
      }
      const methods = {
        google: Option.isSome(settings.value.google),
        email: Option.isSome(settings.value.resend)
      }
      if (!methods.google && !methods.email) {
        yield* Effect.logWarning(
          "Accounts are off: set GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET or RESEND_API_KEY"
        )
        return off
      }
      const { auth, options } = makeAuth(settings.value, database)
      // Creates or updates Better Auth's tables before the first request.
      yield* Effect.promise(async () => {
        const { runMigrations } = await getMigrations(options)
        await runMigrations()
      })
      const currentUser = (request: HttpServerRequest.HttpServerRequest) =>
        Effect.tryPromise(() => auth.api.getSession({ headers: webHeaders(request) }))
          .pipe(
            Effect.map((session): SessionUser | null => session?.user ?? null),
            Effect.catch((error) =>
              Effect.logWarning("Session lookup failed", error).pipe(
                Effect.as(null)
              )
            )
          )
      const isAdmin = (user: SessionUser) => {
        const email = user.email.toLowerCase()
        return user.emailVerified &&
          (admins.has(email) || email.endsWith("@eadenwellness.com"))
      }
      return SiteAuth.of({
        methods,
        auth,
        currentUser,
        isAdmin,
        currentAdmin: (request) =>
          currentUser(request).pipe(
            Effect.map((user) => user !== null && isAdmin(user) ? user : null)
          )
      })
    })
  )
}

// Routes -----------------------------------------------------------------

const noStore = { "cache-control": "no-store" }

const json = (state: AccountState) =>
  HttpServerResponse.jsonUnsafe(Schema.encodeSync(AccountState)(state), {
    headers: noStore
  })

const redirect = (location: string) =>
  HttpServerResponse.redirect(location, { status: 303 })

// Only paths on this site, so a crafted link can't send someone elsewhere
// after signing in.
const safeReturnTo = (value: string | null | undefined) =>
  value !== null && value !== undefined && value.startsWith("/") &&
    !value.startsWith("//")
    ? value
    : "/account"

const webHeaders = (request: HttpServerRequest.HttpServerRequest) =>
  new Headers(request.headers as Record<string, string>)

const searchParams = (request: HttpServerRequest.HttpServerRequest) =>
  new URL(request.url, "http://localhost").searchParams

// A Better Auth response turned into a redirect that keeps its cookies.
const redirectKeepingCookies = (from: Response, location: string) => {
  const headers = new Headers({ location })
  for (const cookie of from.headers.getSetCookie()) {
    headers.append("set-cookie", cookie)
  }
  return HttpServerResponse.fromWeb(new Response(null, { status: 303, headers }))
}

const ordersQuery = `
query AccountOrders($query: String!) {
  customers(first: 1, query: $query) {
    nodes {
      email
      firstName
      orders(first: 20, sortKey: PROCESSED_AT, reverse: true) {
        nodes {
          id
          name
          processedAt
          displayFinancialStatus
          displayFulfillmentStatus
          statusPageUrl
          totalPriceSet { shopMoney { amount currencyCode } }
        }
      }
    }
  }
}`

const OrdersData = Schema.Struct({
  customers: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({
      email: Schema.NullOr(Schema.String),
      firstName: Schema.NullOr(Schema.String),
      orders: Schema.Struct({
        nodes: Schema.Array(Schema.Struct({
          id: Schema.String,
          name: Schema.String,
          processedAt: Schema.String,
          displayFinancialStatus: Schema.NullOr(Schema.String),
          displayFulfillmentStatus: Schema.String,
          statusPageUrl: Schema.String,
          totalPriceSet: Schema.Struct({
            shopMoney: Schema.Struct({
              amount: Schema.String,
              currencyCode: Schema.String
            })
          })
        }))
      })
    }))
  })
})

export const AuthRoutes = HttpRouter.use((router) =>
  Effect.gen(function*() {
    const { auth, methods, currentUser: sessionUser, isAdmin } = yield* SiteAuth
    const admin = yield* ShopifyAdmin
    const checkout = yield* Checkout
    const analytics = yield* Analytics

    // The Shopify customer for a verified email, and their orders.
    const shopifyAccount = (user: SessionUser) =>
      Effect.gen(function*() {
        const fallbackName = user.name.split(" ")[0] || null
        if (!user.emailVerified || !admin.enabled) {
          return {
            firstName: fallbackName,
            email: user.email,
            isAdmin: isAdmin(user),
            orders: []
          }
        }
        const { customers } = yield* admin.query(
          ordersQuery,
          { query: `email:"${user.email.replaceAll("\"", "")}"` },
          OrdersData
        )
        // Shopify's search is fuzzy; only an exact address is theirs.
        const customer = customers.nodes.find((c) =>
          c.email?.toLowerCase() === user.email.toLowerCase()
        )
        const orders: Array<AccountOrder> = (customer?.orders.nodes ?? []).map((
          order
        ) => ({
          id: order.id,
          name: order.name,
          processedAt: order.processedAt,
          financialStatus: order.displayFinancialStatus,
          fulfillmentStatus: order.displayFulfillmentStatus,
          total: order.totalPriceSet.shopMoney,
          statusPageUrl: order.statusPageUrl
        }))
        const account: Account = {
          firstName: customer?.firstName ?? fallbackName,
          email: user.email,
          isAdmin: isAdmin(user),
          orders
        }
        return account
      })

    if (auth !== null) {
      // Better Auth's own endpoints: OAuth callbacks, sign-in link
      // verification, sessions and passkeys.
      yield* router.add("*", `${authBasePath}/*`, (request) =>
        HttpServerRequest.toWeb(request).pipe(
          Effect.flatMap((web) => Effect.promise(() => auth.handler(web))),
          Effect.map(HttpServerResponse.fromWeb)
        ))
    }

    yield* router.add("GET", googleLoginPath, (request) =>
      auth === null || !methods.google
        ? Effect.succeed(redirect("/account"))
        : Effect.tryPromise(() =>
          auth.api.signInSocial({
            body: {
              provider: "google",
              callbackURL: safeReturnTo(searchParams(request).get("return_to")),
              errorCallbackURL: "/account?signin=failed"
            },
            headers: webHeaders(request),
            asResponse: true
          })
        ).pipe(
          Effect.flatMap((response) =>
            Effect.tryPromise(() => response.json() as Promise<{ url?: string }>)
              .pipe(
                Effect.map((body) =>
                  body.url === undefined
                    ? redirect("/account?signin=failed")
                    : redirectKeepingCookies(response, body.url)
                )
              )
          ),
          Effect.catch((error) =>
            Effect.logError("Google sign-in failed to start", error).pipe(
              Effect.as(redirect("/account?signin=failed"))
            )
          )
        ))

    yield* router.add("POST", emailLoginPath, (request) =>
      auth === null || !methods.email
        ? Effect.succeed(redirect("/account"))
        : Effect.gen(function*() {
          const form = yield* request.urlParamsBody
          const email = Option.getOrElse(UrlParams.getFirst(form, "email"), () => "")
            .trim()
          const returnTo = safeReturnTo(
            Option.getOrNull(UrlParams.getFirst(form, "return_to"))
          )
          yield* Effect.tryPromise(() =>
            auth.api.signInMagicLink({
              body: {
                email,
                callbackURL: returnTo,
                errorCallbackURL: "/account?signin=failed"
              },
              headers: webHeaders(request)
            })
          )
          return redirect("/account?signin=sent")
        }).pipe(
          Effect.catch((error) =>
            Effect.logWarning("Sign-in link not sent", error).pipe(
              Effect.as(redirect("/account?signin=failed"))
            )
          )
        ))

    yield* router.add("POST", logoutPath, (request) =>
      auth === null
        ? Effect.succeed(redirect("/"))
        : Effect.tryPromise(() =>
          auth.api.signOut({ headers: webHeaders(request), asResponse: true })
        ).pipe(
          Effect.map((response) => redirectKeepingCookies(response, "/")),
          Effect.catch((error) =>
            Effect.logError("Sign-out failed", error).pipe(
              Effect.as(redirect("/"))
            )
          )
        ))

    yield* router.add("GET", "/api/account", (request) =>
      auth === null
        ? Effect.succeed(json(AccountState.cases.NotConfigured.make({})))
        : sessionUser(request).pipe(
          Effect.flatMap((user) =>
            user === null
              ? Effect.succeed(json(AccountState.cases.SignedOut.make({ methods })))
              : shopifyAccount(user).pipe(
                Effect.map((account) =>
                  json(AccountState.cases.SignedIn.make({ account }))
                )
              )
          ),
          Effect.catch((error) =>
            Effect.logError("Account lookup failed", error).pipe(
              Effect.as(
                HttpServerResponse.text("Account unavailable", {
                  status: 503,
                  headers: noStore
                })
              )
            )
          )
        ))

    // The cart drawer's Checkout button. A signed-in customer's verified
    // email goes on the cart first, so checkout opens with it filled in.
    yield* router.add("GET", checkoutPath, (request) =>
      Effect.gen(function*() {
        const cartId = searchParams(request).get("cart")
        if (cartId === null) return redirect("/")
        yield* analytics.record(request, "checkout", checkoutPath, null)
        const user = yield* sessionUser(request)
        const url = yield* checkout.url({
          cartId,
          buyerEmail: user !== null && user.emailVerified ? user.email : null,
          buyerIp: request.headers["fly-client-ip"]
        })
        return redirect(url ?? "/")
      }).pipe(
        Effect.catch((error) =>
          Effect.logError("Checkout redirect failed", error).pipe(
            Effect.as(redirect("/"))
          )
        )
      ))
  })
)
