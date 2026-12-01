import { Router } from "@effect/ui"
import { BrowserRouter, HtmlHydrate } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { App } from "./App.ts"
import { trackPageViews } from "./pageViews.ts"
import { AppRoute } from "./routes.ts"
import { Carts } from "./services/Carts.ts"
import { Catalog } from "./services/Catalog.ts"
import { Concierge } from "./services/Concierge.ts"
import { CustomerAccount } from "./services/CustomerAccount.ts"
import { Newsletter } from "./services/Newsletter.ts"

const hydrate = Effect.gen(function*() {
  const root = yield* HtmlHydrate.hydrateEffect(
    App,
    Router.props(AppRoute),
    document.getElementById("app")!,
    JSON.parse(document.getElementById("state")!.textContent!)
  )
  yield* root.adopted
  return yield* Effect.never
}).pipe(
  Effect.scoped,
  Effect.provide(
    Layer.mergeAll(
      BrowserRouter.layer({ routes: AppRoute }),
      Layer.mergeAll(
        Catalog.layerHttp,
        Carts.layerHttp,
        Concierge.layerHttp,
        CustomerAccount.layerHttp,
        Newsletter.layerHttp
      ).pipe(Layer.provide(FetchHttpClient.layer))
    )
  )
)

// A stale chunk after a deploy fails to load; a reload fetches the new one.
window.addEventListener("vite:preloadError", () => location.reload())

trackPageViews()
Effect.runFork(hydrate)
