import type { Faq } from "#domain/Product"
import { Accordion, AccordionItem } from "@effect/ui-kit"
import type { Html } from "@effect/ui/html"

// The general questions, shown on the product pages under "How does it
// work?" and on the home page. The design shows the questions only; each
// answer restates copy from elsewhere in the design (the How it Works steps
// and the sourcing statement on the home page).
export const generalFaqs: ReadonlyArray<Faq> = [
  {
    question: "How does your process work?",
    answer:
      "Explore peptides by goal, then select and purchase the option—or combination—that best aligns with what you want to improve. You complete a questionnaire about your health history, medications, and goals, and a licensed medical provider crafts your personalized plan. Once approved, your prescription ships with clear directions and any supplies it needs, such as syringes and alcohol pads for injectables."
  },
  {
    question: "How long does it take to get started?",
    // PLACEHOLDER: the design gives no timeline. Replace with EADÉN's copy.
    answer:
      "Once you select and purchase, your order is submitted for medical review and you complete your questionnaire. Once approved, your prescription ships quickly."
  },
  {
    question: "Who prescribes the treatments?",
    answer:
      "A licensed medical provider. They use your health history, medications, and goals to craft your personalized plan—approving your selection or recommending a more appropriate adjustment."
  },
  {
    question: "Where are prescriptions filled?",
    answer:
      "We source exclusively from a select network of premier U.S. compounding pharmacies, chosen for their expertise, credentials & rigorous quality practices."
  },
  {
    question: "Are treatments tested for quality and purity?",
    answer:
      "Every Certificate of Analysis is reviewed to verify purity, potency & identity. Temperature-regulated packaging is used when required to preserve product integrity."
  }
]

// An accordion of questions; the caller owns which items are open.
export const FaqAccordion = <M>(h: Html.H<M>, options: {
  readonly key: string
  readonly faqs: ReadonlyArray<Faq>
  readonly open: ReadonlyArray<string>
  readonly onToggled: (value: ReadonlyArray<string>) => M
  readonly heading: "h2" | "h3"
}) =>
  Accordion(h, {
    key: options.key,
    props: { value: options.open, hiddenUntilFound: true },
    onEmit: { Toggled: ({ value }) => options.onToggled(value) },
    view: (accordion) =>
      accordion.root(h.div.class("product-faq", `product-faq-${options.key}`))
        .children(
          options.faqs.map((faq, index) =>
            AccordionItem(h, {
              key: `${options.key}-${index}`,
              props: { value: `${options.key}-${index}`, index },
              view: (item) =>
                item.root(h.div.class("product-faq-item")).children(
                  item.header(h[options.heading].class("product-faq-heading"))
                    .children(
                      item.trigger(h.button.class("product-faq-trigger"))
                        .children(
                          h.span(faq.question),
                          h.span.attr("aria-hidden", "true").class(
                            "product-faq-icon"
                          )
                        )
                    ),
                  item.panel(h.div.class("product-faq-panel"))?.children(
                    h.p.class("product-faq-answer").children(faq.answer)
                  )
                )
            })
          )
        )
  })

// "Frequently asked questions": the general questions under a mono heading.
export const GeneralQuestions = <M>(h: Html.H<M>, options: {
  readonly open: ReadonlyArray<string>
  readonly onToggled: (value: ReadonlyArray<string>) => M
}) =>
  h.section.attr("aria-labelledby", "general-questions-title").class(
    "product-questions"
  ).children(
    h.h2.attr("id", "general-questions-title").class(
      "product-questions-title"
    ).children("Frequently asked questions"),
    FaqAccordion(h, {
      key: "questions",
      faqs: generalFaqs,
      open: options.open,
      onToggled: options.onToggled,
      heading: "h3"
    })
  )
