/// <reference types="@effect/ui/html/HtmlServerViteDocument" />
import { layerHttp } from "@effect/ui/html/HtmlServerHttp"
import { Layer } from "effect"
import { document } from "virtual:@effect/ui/document"
import { App } from "./App.ts"
import { AppRoute } from "./routes.ts"
import { AdminChatRoutes } from "./server/AdminChats.ts"
import { AdminSubscriberRoutes } from "./server/AdminSubscribers.ts"
import { Analytics, AnalyticsRoutes } from "./server/Analytics.ts"
import { AuthRoutes, SiteAuth } from "./server/Auth.ts"
import { AskVoiceRoutes } from "./server/AskVoice.ts"
import { ShopApiLive, ShopServices } from "./server/ShopLive.ts"

// Pages, `/api` and the account routes from one handler: `vite dev` serves
// it per request, and `vite build` writes it to `dist-server/` for
// `server.mjs`. Pages render with the same services the API uses, so a
// server render reads Shopify directly instead of calling its own API.
export default Layer.mergeAll(
  ShopApiLive,
  AskVoiceRoutes,
  Layer.mergeAll(AuthRoutes, AdminChatRoutes, AdminSubscriberRoutes, AnalyticsRoutes).pipe(
    Layer.provide(Layer.mergeAll(SiteAuth.layer, Analytics.layer))
  ),
  layerHttp(App, { routes: AppRoute, budget: "1500 millis", document })
).pipe(Layer.provide(ShopServices))

// Every page shows live catalog data, so nothing is prerendered.
export const prerender: ReadonlyArray<string> = []
