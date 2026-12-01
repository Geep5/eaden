import { HealthGuide } from "#components/HealthGuide"
import { guideArticles } from "#domain/Guide"
import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { homeUrl } from "../routes.ts"
import { NotFoundPage } from "./NotFoundPage.ts"

// One Health Guide article: title over its photo, then the sections, the
// educational-only note, and the rest of the guide underneath.
export const GuidePage = Html.component({
  name: "GuidePage",
  props: Schema.Struct({ slug: Schema.String }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: ({ props }) => [
    Head.title(
      guideArticles.find((article) => article.slug === props.slug)?.title ??
        "Health Guide"
    )
  ],
  view: (h) => {
    const article = guideArticles.find((entry) =>
      entry.slug === h.props.slug
    )
    if (article === undefined) return NotFoundPage(h)
    return h.main.class("page guide-article").children(
      h.header.class("guide-article-header").children(
        h.p.class("guide-article-eyebrow mono").children(
          h.a.attr("href", homeUrl).children("Health Guide"),
          ` · ${article.date}`
        ),
        h.h1.class("guide-article-title").children(article.title)
      ),
      h.img.attrs({ src: article.image.url, alt: article.image.alt })
        .class("guide-article-image"),
      h.div.class("guide-article-body").children(
        h.p.class("guide-article-intro").children(article.intro),
        article.sections.map((section) =>
          h.section.key(section.heading).class("guide-article-section")
            .children(
              h.h2.children(section.heading),
              section.paragraphs.map((paragraph, index) =>
                h.p.key(String(index)).children(paragraph)
              ),
              section.steps !== undefined &&
                h.ol.children(
                  section.steps.map((step, index) =>
                    h.li.key(String(index)).children(step)
                  )
                )
            )
        ),
        h.p.class("guide-article-note mono").children(
          "Educational information only, not medical advice. Your licensed provider makes all treatment decisions."
        )
      ),
      HealthGuide(h)
    )
  }
})
