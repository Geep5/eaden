import { guideArticles } from "#domain/Guide"
import type { Html } from "@effect/ui/html"
import { guideUrl } from "../routes.ts"

// "Health Guide": a row of article cards on a dark, warm gradient, shown on
// the home page and the product pages. Each card opens its article.
export const HealthGuide = <M>(h: Html.H<M>) =>
  h.section.class("health-guide").attr("aria-labelledby", "health-guide-title")
    .attr("data-header-tone", "light")
    .children(
      h.h2.attr("id", "health-guide-title").class("health-guide-title mono")
        .children("Health Guide"),
      h.ul.class("health-guide-cards").children(
        guideArticles.map((article) =>
          h.li.key(article.slug).children(
            h.a.attr("href", guideUrl(article.slug)).class("health-guide-card")
              .children(
                h.img.attrs({
                  src: article.image.url,
                  alt: "",
                  loading: "lazy",
                  decoding: "async"
                }).class("health-guide-image"),
                h.span.class("health-guide-tag mono").children("Article"),
                h.span.class("health-guide-card-title").children(article.title),
                h.span.class("health-guide-date").children(article.date)
              )
          )
        )
      )
    )
