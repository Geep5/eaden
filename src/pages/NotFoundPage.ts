import type { Html } from "@effect/ui/html"
import { homeUrl, shopUrl } from "../routes.ts"

export const NotFoundPage = <M>(h: Html.H<M>) =>
  h.main.class("not-found").children(
    h.p.class("eyebrow").children("404"),
    h.h1("This page doesn’t exist."),
    h.p(
      h.a.attr("href", homeUrl).class("link-underline").children("Home"),
      " · ",
      h.a.attr("href", shopUrl()).class("link-underline").children("Shop all")
    )
  )
