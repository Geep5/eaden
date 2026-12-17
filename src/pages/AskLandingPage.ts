import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { AskEaden } from "./home/HomeSections.ts"

// "Ask EADÉN", from the top navigation: opens with the home page's "Where
// would you like to begin?" section (its button and prompts lead into the
// chat at /ask), then what she helps with. The floating Ask EADÉN card
// appears once that opening section is scrolled past.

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
      AskEaden(h, true),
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
        ),
        h.p.class("ask-landing-note mono").children(
          "Educational guidance only, not medical advice. Your licensed provider makes all treatment decisions."
        )
      )
      // The dosing calculator (#components/DoseCalculator) is hidden for the
      // LegitScript review; render `DoseCalculator(h, {})` here, and restore
      // the "Dosage Calculator" header link, to bring it back.
    )
})
