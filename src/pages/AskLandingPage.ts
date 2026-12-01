import { AskPortrait } from "#components/AskConcierge"
import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { askUrl } from "../routes.ts"

// "Ask EADÉN": what the concierge is, what it helps with, and ways into the
// conversation (/ask), which the top navigation leads here first.

const helps = [
  {
    title: "Find peptides that fit your goals",
    body:
      "Tell her what you want to feel or improve, from energy and sleep to recovery or skin, and she'll walk you through the options that match."
  },
  {
    title: "Understand a peptide",
    body:
      "Ask what a peptide is, how it works in the body, what the research does and doesn't show, and how it compares with others."
  },
  {
    title: "Prepare for your consultation",
    body:
      "Work out the questions to bring and the details to share, so your conversation with your licensed provider is clear and well informed."
  }
] as const

const examples = [
  "Which peptides match my goals?",
  "Compare BPC-157 and TB-500",
  "What should I know about tirzepatide?",
  "Help me prepare for my consultation"
] as const

const arrowUpRight = "M5.5 14.5 14.5 5.5M7 5.5h7.5V13"

export const AskLandingPage = Html.component({
  name: "AskLandingPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Ask EADÉN")],
  view: (h) =>
    h.main.class("page ask-landing").children(
      h.section.class("ask-landing-hero").attr(
        "aria-labelledby",
        "ask-landing-title"
      ).children(
        h.div.class("ask-landing-copy").children(
          h.p.class("ask-landing-eyebrow eyebrow").children(
            h.span.class("status-dot").attr("aria-hidden", "true"),
            "AI-powered peptide guidance"
          ),
          h.h1.attr("id", "ask-landing-title").class("ask-landing-title")
            .children("Ask EADÉN"),
          h.p.class("ask-landing-lead").children(
            "Your personal guide to peptides, on call around the clock."
          ),
          h.p.class("ask-landing-body").children(
            "Ask EADÉN is an AI concierge that helps you explore peptides in plain language. Share your goals or a question, and she'll help you understand your options and prepare for an informed conversation with your licensed provider."
          ),
          h.a.attr("href", askUrl()).class("ask-landing-cta").children(
            "Start a conversation",
            h.svg.attrs({
              viewBox: "0 0 20 20",
              fill: "none",
              stroke: "currentColor",
              "stroke-width": "1.5",
              "aria-hidden": "true"
            }).children(h.path.attr("d", "M3 10h13M11 4.5 16.5 10 11 15.5"))
          )
        ),
        AskPortrait(h, "ask-landing-portrait")
      ),
      h.section.class("ask-landing-helps").attr(
        "aria-labelledby",
        "ask-landing-helps-title"
      ).children(
        h.h2.attr("id", "ask-landing-helps-title").class(
          "ask-landing-section-title"
        ).children("What she can help with"),
        h.ol.class("ask-landing-help-list").children(
          helps.map((help, index) =>
            h.li.key(help.title).class("ask-landing-help").children(
              h.p.class("ask-landing-help-number mono").children(
                String(index + 1).padStart(2, "0")
              ),
              h.h3.class("ask-landing-help-title").children(help.title),
              h.p.class("ask-landing-help-body").children(help.body)
            )
          )
        )
      ),
      h.section.class("ask-landing-examples").attr(
        "aria-labelledby",
        "ask-landing-examples-title"
      ).children(
        h.h2.attr("id", "ask-landing-examples-title").class(
          "ask-landing-section-title"
        ).children("Try asking"),
        h.ul.class("ask-landing-example-list").children(
          examples.map((example) =>
            h.li.key(example).children(
              h.a.attr("href", askUrl(example)).class("ask-landing-example")
                .children(
                  example,
                  h.svg.attrs({
                    viewBox: "0 0 20 20",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "1.5",
                    "aria-hidden": "true"
                  }).children(h.path.attr("d", arrowUpRight))
                )
            )
          )
        ),
        h.p.class("ask-landing-note mono").children(
          "Educational guidance only, not medical advice. Your licensed provider makes all treatment decisions."
        )
      )
    )
})
