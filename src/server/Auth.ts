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

// The sign-in email, in the site's look: logo, one black button, hairlines,
// mono labels. Tables and inline styles, so Gmail, Outlook and Apple Mail
// all render it; the logo is a PNG because mail clients don't show SVG.
const signInEmail = (url: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>Sign in to EADÉN</title>
</head>
<body style="margin:0;padding:0;background:#f2f2f2;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your one-time sign-in link. It expires in 10 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;">
<tr><td align="center" style="padding:40px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;">
    <tr><td align="center" style="padding:44px 40px 36px;border-bottom:1px solid #e6e6e6;">
      <a href="https://eadenwellness.com" style="text-decoration:none;"><img src="https://eadenwellness.com/images/email-logo.png" width="160" height="48" alt="EADÉN" style="display:block;border:0;width:160px;height:48px;"></a>
    </td></tr>
    <tr><td style="padding:40px 40px 8px;font-family:Helvetica,Arial,sans-serif;color:#111111;">
      <p style="margin:0 0 14px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#707070;">Sign in</p>
      <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;font-weight:400;letter-spacing:-0.3px;">Your sign-in link</h1>
      <p style="margin:0 0 28px;font-size:15px;line-height:1.6;color:#444444;">Tap the button below to sign in to your EADÉN account. The link works once and expires in 10 minutes.</p>
    </td></tr>
    <tr><td style="padding:0 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td align="center" bgcolor="#111111" style="background:#111111;">
          <a href="${url}" style="display:block;padding:17px 24px;font-family:Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#ffffff;text-decoration:none;">Sign in to EADÉN</a>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:28px 40px 40px;font-family:Helvetica,Arial,sans-serif;">
      <p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#707070;">Button not working? Paste this link into your browser:</p>
      <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;"><a href="${url}" style="color:#111111;">${url}</a></p>
    </td></tr>
    <tr><td style="padding:24px 40px 32px;border-top:1px solid #e6e6e6;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#8a8a8a;">
      If you didn’t ask to sign in, you can ignore this email; no one can sign in without this link.<br><br>
      EADÉN Wellness · 841 Tenth Street, Santa Monica, CA 90403<br>
      <a href="mailto:hello@eadenwellness.com" style="color:#8a8a8a;">hello@eadenwellness.com</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`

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
      subject: "Sign in to EADÉN",
      html: signInEmail(url),
      text: `Sign in to EADÉN\n\nUse this link to sign in to your account. It works once and expires in 10 minutes:\n${url}\n\nIf you didn't ask to sign in, you can ignore this email.\n\nEADÉN Wellness · hello@eadenwellness.com`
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
