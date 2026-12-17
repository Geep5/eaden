import type { Html } from "@effect/ui/html"

// The four steps shown on the home page ("How it Works") and the product
// page ("How does it work?"). The caller draws the heading above it.

const steps = [
  {
    title: "Explore & select",
    word: "Explore",
    body:
      "Explore peptides by goal, then select and purchase the option—or combination—that best aligns with what you want to improve. Your order is then submitted for medical review.",
    image: "/images/eye-asian.webp",
    alt: "Close-up of an eye"
  },
  {
    title: "Complete your questionnaire",
    word: "Guidance",
    body:
      "Share your health history, medications, and goals. A licensed medical provider will use this information to craft your personalized plan—approving your selection or recommending a more appropriate adjustment. Some states require a live visit with a provider before treatment: District of Columbia (DC), Kansas (KS), Louisiana (LA), Mississippi (MS), New Mexico (NM), Rhode Island (RI) and West Virginia (WV).",
    image: "/images/arms-embrace.webp",
    alt: "Two people with arms interlaced"
  },
  {
    title: "Delivered with care",
    word: "Receive",
    body:
      "Once approved, your prescription ships quickly with syringes, alcohol pads, and clear directions. Temperature-regulated packaging is used when required to preserve product integrity.",
    image: "/images/vial-tilted-small.webp",
    alt: "A peptide vial"
  },
  {
    title: "Begin your personalized plan",
    word: "Begin",
    body:
      "Follow your tailored directions and begin targeted peptide care designed around your body, your goals, and the way you want to feel.",
    image: "/images/torso-side.webp",
    alt: "Side of a torso in warm light"
  }
] as const

export const HowItWorks = <M>(h: Html.H<M>) =>
  h.ol.class("how-it-works").children(
    steps.map((step, index) =>
      h.li.key(step.title).class("how-step").children(
        // Hover blurs the photo and fades the step's one-word theme over it.
        h.div.class("how-step-media").children(
          h.img.attrs({ src: step.image, alt: step.alt, loading: "lazy" }),
          h.span.class("how-step-word").attr("aria-hidden", "true")
            .children(step.word)
        ),
        h.div.class("how-step-text").children(
          h.p.class("how-step-number mono").children(`Step ${index + 1}`),
          h.h3.class("how-step-title").children(step.title),
          h.p.class("how-step-body").children(step.body)
        )
      )
    )
  )
