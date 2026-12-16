import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { termsUrl } from "../routes.ts"

// The Subscription & Refund Policy, mirroring the policy on EADÉN's sister
// site, Unearthed Wellness. Opens on a full-bleed photograph, then the policy
// at a glance, then each section beside a sticky index of all of them.

type Block =
  | { readonly _tag: "p"; readonly text: string }
  | { readonly _tag: "list"; readonly items: ReadonlyArray<string> }
  | { readonly _tag: "sub"; readonly text: string }

const p = (text: string): Block => ({ _tag: "p", text })
const list = (...items: ReadonlyArray<string>): Block => ({
  _tag: "list",
  items
})
const sub = (text: string): Block => ({ _tag: "sub", text })

const sections: ReadonlyArray<{
  readonly id: string
  readonly title: string
  readonly blocks: ReadonlyArray<Block>
}> = [
  {
    id: "subscriptions",
    title: "Subscriptions",
    blocks: [
      p(
        "Some of our offerings are structured as ongoing subscriptions to support consistency in your protocol and experience."
      ),
      p("When you enroll, you’re opting into a recurring plan that:"),
      list(
        "Automatically renews on a set cadence (monthly or as specified at checkout)",
        "Ensures continuity in access, care coordination, and fulfillment",
        "Bills your selected payment method at the start of each cycle"
      ),
      p("You can manage or cancel your subscription at any time through your account.")
    ]
  },
  {
    id: "billing",
    title: "Billing",
    blocks: [
      p(
        "Payments are processed at the time of purchase and at the beginning of each renewal period."
      ),
      p("You’re responsible for:"),
      list(
        "Keeping your payment method current and valid",
        "Reviewing your subscription details before purchase",
        "Any charges incurred prior to cancellation"
      ),
      p("If a payment fails, access to services may be paused until the issue is resolved.")
    ]
  },
  {
    id: "refunds",
    title: "Refunds",
    blocks: [
      p(
        "All sales are final. Because our services involve immediate coordination, provider time, and pharmacy processing, we do not offer refunds, except where required by law."
      ),
      sub("Consultations"),
      p(
        "Once a consultation is scheduled or completed, it is considered fulfilled and is non-refundable."
      ),
      sub("Prescriptions & products"),
      p(
        "Once a prescription has been issued, processed, or shipped, it cannot be returned or refunded."
      ),
      sub("Subscriptions"),
      p("Subscription fees are non-refundable once a billing cycle has started."),
      sub("Arrived broken or damaged"),
      p(
        "The one exception: if your order arrives broken or damaged, such as a cracked vial, email us with photos as soon as you receive it and we will replace it or refund it. Please don’t use a damaged product."
      )
    ]
  },
  {
    id: "timing",
    title: "A note on timing",
    blocks: [
      p(
        "Many parts of this process begin quickly after purchase, including intake review, provider coordination, and pharmacy preparation."
      ),
      p(
        "For that reason, we’re not always able to pause or reverse an order once it’s in motion."
      ),
      p(
        "If you’re unsure about moving forward, we recommend reaching out before completing your purchase."
      )
    ]
  },
  {
    id: "disputes",
    title: "Payment disputes",
    blocks: [
      p(
        "If something doesn’t feel right, we’re here to help. Please reach out to our support team first."
      ),
      p("Filing a chargeback or dispute without contacting us may result in:"),
      list(
        "Temporary or permanent account suspension",
        "Disruption in access to services"
      ),
      p("We always aim to resolve things directly and thoughtfully.")
    ]
  },
  {
    id: "changes",
    title: "Changes to plans or pricing",
    blocks: [
      p(
        "As we continue to evolve, we may update our offerings, pricing, or subscription structure."
      ),
      p("Any meaningful changes will be communicated in advance when applicable.")
    ]
  }
]

const glance = [
  {
    label: "Renews",
    text: "Subscriptions renew automatically, monthly or as set at checkout."
  },
  {
    label: "Cancel",
    text: "Manage or cancel any time from your account."
  },
  {
    label: "Refunds",
    text: "All sales are final, unless your order arrives broken or damaged."
  }
] as const

const Block = <M>(h: Html.H<M>, block: Block, key: string) => {
  switch (block._tag) {
    case "p":
      return h.p.key(key).children(block.text)
    case "sub":
      return h.h3.key(key).class("policy-subheading mono").children(block.text)
    case "list":
      return h.ul.key(key).class("policy-list").children(
        block.items.map((item) => h.li.key(item).children(item))
      )
  }
}

export const RefundPolicyPage = Html.component({
  name: "RefundPolicyPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Subscription & Refund Policy")],
  view: (h) =>
    h.main.class("policy").children(
      h.header.class("policy-hero").attr("data-header-tone", "light").children(
        h.img.attrs({
          src: "/images/hands-golden-water.webp",
          alt: "",
          decoding: "async"
        }).class("policy-hero-image"),
        h.div.class("policy-hero-copy").children(
          h.p.class("policy-eyebrow mono").children("EADÉN Wellness"),
          h.h1.class("policy-title").children(
            "Subscription",
            h.br,
            "& Refund Policy"
          ),
          h.p.class("policy-lead").children(
            "We aim to keep things simple, transparent, and aligned with how our services are designed to work."
          )
        )
      ),
      h.section.class("policy-intro").children(
        h.p.class("policy-intro-text").children(
          "Because our model involves personalized coordination between telehealth providers, pharmacies, and fulfillment timelines, there are a few important things to understand around subscriptions, billing, and refunds."
        ),
        h.ol.class("policy-glance").attr("aria-label", "At a glance").children(
          glance.map((item, index) =>
            h.li.key(item.label).class("policy-glance-item").children(
              h.p.class("policy-glance-number mono").children(
                String(index + 1).padStart(2, "0")
              ),
              h.h2.class("policy-glance-label").children(item.label),
              h.p.class("policy-glance-text").children(item.text)
            )
          )
        )
      ),
      h.div.class("policy-body").children(
        h.nav.class("policy-index").attr("aria-label", "Sections").children(
          h.ol(
            sections.map((section, index) =>
              h.li.key(section.id).children(
                h.a.attr("href", `#${section.id}`).children(
                  h.span.class("mono").children(
                    String(index + 1).padStart(2, "0")
                  ),
                  section.title
                )
              )
            )
          )
        ),
        h.div.class("policy-sections").children(
          sections.map((section, index) =>
            h.section.key(section.id).attr("id", section.id)
              .class("policy-section").children(
                h.p.class("policy-section-number mono").children(
                  String(index + 1).padStart(2, "0")
                ),
                h.h2.class("policy-heading").children(section.title),
                h.div.class("policy-section-body").children(
                  section.blocks.map((block, i) =>
                    Block(h, block, `${section.id}-${i}`)
                  )
                )
              )
          )
        )
      ),
      h.section.class("policy-support").attr("data-header-tone", "light")
        .children(
          h.h2.class("policy-support-title").children("Need support?"),
          h.p.class("policy-support-text").children(
            "We’re here to help. Write to us before you purchase, or any time something doesn’t feel right."
          ),
          h.a.attr("href", "mailto:hello@eadenwellness.com")
            .class("policy-support-link").children("hello@eadenwellness.com"),
          h.a.attr("href", "tel:+19497761555")
            .class("policy-support-link").children("(949) 776-1555"),
          h.a.attr("href", termsUrl).class("policy-support-terms mono")
            .children("Read our Terms & Conditions")
        )
    )
})
