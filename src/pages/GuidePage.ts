import { GuideCard, HealthGuide } from "#components/HealthGuide"
import { type GuideArticle, guideArticles } from "#domain/Guide"
import { Head } from "@effect/ui"
import { Html, HtmlHead } from "@effect/ui/html"
import { Schema } from "effect"
import { guideIndexUrl, guideUrl } from "../routes.ts"
import { NotFoundPage } from "./NotFoundPage.ts"

const site = "https://eadenwellness.com"

// What search engines and link previews read for a page: its description,
// canonical address and share card.
const pageMeta = (
  path: string,
  title: string,
  description: string,
  image: string,
  type: "article" | "website"
) => [
  HtmlHead.meta({ name: "description", content: description }),
  HtmlHead.link({ rel: "canonical", href: `${site}${path}` }),
  HtmlHead.meta({ property: "og:title", content: title }),
  HtmlHead.meta({ property: "og:description", content: description }),
  HtmlHead.meta({ property: "og:url", content: `${site}${path}` }),
  HtmlHead.meta({ property: "og:type", content: type }),
  HtmlHead.meta({ property: "og:image", content: `${site}${image}` })
]

// The article and its questions, as structured data for search results.
const articleData = (article: GuideArticle) =>
  HtmlHead.jsonLd({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        image: `${site}${article.image.url}`,
        datePublished: article.published,
        author: { "@type": "Organization", name: "EADÉN Wellness" },
        publisher: { "@type": "Organization", name: "EADÉN Wellness" },
        mainEntityOfPage: `${site}${guideUrl(article.slug)}`
      },
      {
        "@type": "FAQPage",
        mainEntity: article.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer }
        }))
      }
    ]
  }, { key: "guide-article" })

// One Health Guide article: title over its photo, then the sections, its
// common questions, the educational-only note, and more articles underneath.
export const GuidePage = Html.component({
  name: "GuidePage",
  props: Schema.Struct({ slug: Schema.String }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: ({ props }) => {
    const article = guideArticles.find((entry) => entry.slug === props.slug)
    return article === undefined
      ? [Head.title("Peptide Wisdom")]
      : [
        Head.title(article.title),
        ...pageMeta(
          guideUrl(article.slug),
          article.title,
          article.description,
          article.image.url,
          "article"
        ),
        articleData(article)
      ]
  },
  view: (h) => {
    const article = guideArticles.find((entry) =>
      entry.slug === h.props.slug
    )
    if (article === undefined) return NotFoundPage(h)
    return h.main.class("page guide-article").children(
      h.header.class("guide-article-header").children(
        h.p.class("guide-article-eyebrow mono").children(
          h.a.attr("href", guideIndexUrl).children("Peptide Wisdom"),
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
        h.section.class("guide-article-faqs").attr(
          "aria-labelledby",
          "guide-faqs-title"
        ).children(
          h.h2.attr("id", "guide-faqs-title").children("Common questions"),
          h.dl(
            article.faqs.map((faq) =>
              h.div.key(faq.question).class("guide-article-faq").children(
                h.dt(faq.question),
                h.dd(faq.answer)
              )
            )
          )
        ),
        h.p.class("guide-article-note mono").children(
          "Educational information only, not medical advice. Your licensed provider makes all treatment decisions."
        )
      ),
      HealthGuide(h, article.slug)
    )
  }
})

const indexDescription =
  "Clear, practical answers about peptides: how to inject and store them, what to expect from tirzepatide, GHK-Cu, NAD+ and more, from EADÉN Wellness."

// Every Health Guide article, newest first.
export const GuideIndexPage = Html.component({
  name: "GuideIndexPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [
    Head.title("Peptide Wisdom"),
    ...pageMeta(
      guideIndexUrl,
      "Peptide Wisdom | EADÉN",
      indexDescription,
      guideArticles[0]?.image.url ?? "/images/og-eaden.jpg",
      "website"
    )
  ],
  view: (h) =>
    h.main.class("page guide-index").children(
      h.section.class("health-guide guide-index-list")
        .attr("data-header-tone", "light")
        .attr("aria-labelledby", "guide-index-title").children(
          h.h1.attr("id", "guide-index-title").class("health-guide-title")
            .children("Peptide Wisdom"),
          h.p.class("guide-index-intro").children(
            "Clear, practical answers to the questions we hear most, from your first injection to how each peptide works."
          ),
          h.ul.class("health-guide-cards").children(
            guideArticles.map((article) => GuideCard(h, article))
          )
        )
    )
})
