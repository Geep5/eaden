import { type GuideArticle, guideArticles } from "#domain/Guide"
import type { Html } from "@effect/ui/html"
import { guideIndexUrl, guideUrl } from "../routes.ts"

// One article card: photo, tag, title and date, opening the article.
export const GuideCard = <M>(h: Html.H<M>, article: GuideArticle) =>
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

// "Peptide Wisdom": the four newest article cards on a dark, warm gradient,
// shown on the home page, the product pages and under each article, with a
// link to every article. `exclude` leaves out the article being read.
export const HealthGuide = <M>(h: Html.H<M>, exclude?: string) =>
  h.section.class("health-guide").attr("aria-labelledby", "health-guide-title")
    .attr("data-header-tone", "light")
    .children(
      h.div.class("health-guide-head").children(
        h.h2.attr("id", "health-guide-title").class("health-guide-title")
          .children("Peptide Wisdom"),
        h.a.attr("href", guideIndexUrl).class("health-guide-all mono")
          .children(`All articles (${guideArticles.length})`)
      ),
      h.ul.class("health-guide-cards").children(
        guideArticles.filter((article) => article.slug !== exclude).slice(0, 4)
          .map((article) => GuideCard(h, article))
      )
    )
