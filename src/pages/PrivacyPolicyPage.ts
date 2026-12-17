import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { refundPolicyUrl, termsUrl } from "../routes.ts"

// The Privacy Policy, in the Subscription & Refund Policy's layout. It
// describes what this site actually does: accounts (Better Auth), orders in
// Shopify, Ask EADÉN transcripts (redacted, kept CHAT_RETENTION_DAYS = 90),
// email through Resend. Clinical care and its records belong to the
// telehealth provider, not this site. Not yet reviewed by counsel.

type Block =
  | { readonly _tag: "p"; readonly text: string }
  | { readonly _tag: "list"; readonly items: ReadonlyArray<string> }

const p = (text: string): Block => ({ _tag: "p", text })
const list = (...items: ReadonlyArray<string>): Block => ({
  _tag: "list",
  items
})

const sections: ReadonlyArray<{
  readonly id: string
  readonly title: string
  readonly blocks: ReadonlyArray<Block>
}> = [
  {
    id: "collect",
    title: "What we collect",
    blocks: [
      p("We collect only what we need to run eadenwellness.com and serve you:"),
      list(
        "Account details: your email address, and your name and profile photo if you sign in with Google",
        "Order details: what you buy, your shipping and billing information, and your order history, handled through our store platform",
        "Ask EADÉN conversations: the questions you ask our AI concierge and its answers",
        "Newsletter signups: your email address and your marketing preference",
        "Basic technical information: your IP address, browser and device, used to keep the site secure and working",
        "Site analytics: the pages you visit, where you came from, and your approximate location (city), which we derive from your IP address without storing the address itself"
      ),
      p(
        "We don’t ask for, and you shouldn’t share, medical records, insurance details or government ID numbers on this site."
      )
    ]
  },
  {
    id: "use",
    title: "How we use it",
    blocks: [
      list(
        "To sign you in and keep your account secure",
        "To process, ship and support your orders",
        "To answer your questions through Ask EADÉN and to improve its answers",
        "To send the emails you ask for, such as sign-in links, order updates and, if you subscribe, our newsletter",
        "To prevent fraud and abuse, and to meet legal obligations"
      ),
      p("We don’t sell your personal information, and we don’t use it for third-party advertising.")
    ]
  },
  {
    id: "ask-eaden",
    title: "Ask EADÉN",
    blocks: [
      p(
        "Ask EADÉN is an AI concierge for general education. It isn’t a clinician and doesn’t see your account, orders or prescriptions."
      ),
      list(
        "Before a message is processed or saved, we automatically remove details such as names, email addresses, phone numbers, card numbers and dates",
        "Conversations are saved without your name or account, and are deleted automatically after 90 days",
        "Our team may read conversations to check the quality and safety of answers",
        "Messages are processed by our AI provider to generate replies, under terms that don’t allow them to train their models on your conversations",
        "If you hold the microphone to talk, the recording is sent to our AI provider to be turned into text, which is then handled like a typed message. Replies are read aloud using our AI provider’s voice. We don’t keep the recordings or the audio"
      ),
      p(
        "If you describe an emergency, Ask EADÉN will direct you to emergency services. Please don’t rely on it for urgent medical needs."
      )
    ]
  },
  {
    id: "care",
    title: "Clinical care",
    blocks: [
      p(
        "Medical questionnaires, provider consultations and prescriptions are handled by our independent telehealth provider and its licensed clinicians and pharmacies. Their handling of your health information is governed by their own privacy notices and, where applicable, HIPAA."
      )
    ]
  },
  {
    id: "hipaa",
    title: "Protected health information (HIPAA)",
    blocks: [
      p(
        "When you receive medical services through EADÉN, the medical information you share with your independent provider, and the information generated about your treatment, is “Protected Health Information” (PHI). PHI is governed by the HIPAA Privacy and Security Rules and the Notice of Privacy Practices that your provider or partner pharmacy makes available to you. EADÉN acts as a business associate to the providers and pharmacies that hold the patient relationship and processes PHI only as permitted by HIPAA and the relevant business-associate agreements."
      )
    ]
  },
  {
    id: "sharing",
    title: "Who we share it with",
    blocks: [
      p("We share information only with the service providers that help us run EADÉN, and only for that purpose:"),
      list(
        "Our e-commerce platform, for products, checkout and orders",
        "Our hosting provider, which runs the site and stores its data",
        "Our email provider, which delivers sign-in links and other email",
        "Google, if you choose to sign in with Google",
        "Our AI provider, which generates Ask EADÉN’s replies, transcribes voice messages and reads replies aloud",
        "Our telehealth provider, for care you request"
      ),
      p("We may also disclose information when the law requires it, or to protect our customers and our business.")
    ]
  },
  {
    id: "cookies",
    title: "Cookies",
    blocks: [
      p(
        "We use essential cookies to keep you signed in and protect sign-in. We don’t use advertising or analytics cookies: our own visit counts don’t use cookies and can’t follow you from one day to the next. Your browser settings let you clear or block cookies, but parts of the site, such as your account, won’t work without them."
      )
    ]
  },
  {
    id: "retention",
    title: "How long we keep it",
    blocks: [
      list(
        "Your account, for as long as it’s open",
        "Ask EADÉN conversations, for 90 days",
        "Order records, for as long as the law and our accounting require"
      )
    ]
  },
  {
    id: "choices",
    title: "Your choices",
    blocks: [
      p(
        "You can ask us to access, correct or delete your personal information, or to close your account, by emailing hello@eadenwellness.com. You can unsubscribe from our newsletter at any time using the link in any email. Depending on where you live, including California, you may have additional rights, and we won’t treat you differently for using them."
      )
    ]
  },
  {
    id: "security",
    title: "Security",
    blocks: [
      p(
        "We use encryption in transit, access controls and secure, passwordless sign-in to protect your information. No system is perfectly secure, so please contact us right away if you think your account has been compromised."
      )
    ]
  },
  {
    id: "children",
    title: "Children",
    blocks: [
      p("EADÉN is for adults 18 and over. We don’t knowingly collect information from anyone under 18.")
    ]
  },
  {
    id: "changes",
    title: "Changes",
    blocks: [
      p(
        "We may update this policy as our services change. We’ll post the new version here with its effective date, and tell you about meaningful changes. This policy is effective December 1, 2026."
      )
    ]
  }
]

const glance = [
  {
    label: "Never sold",
    text: "We don’t sell your personal information or use it for ads."
  },
  {
    label: "Ask EADÉN",
    text: "Chats are saved without your name and deleted after 90 days."
  },
  {
    label: "Your call",
    text: "Ask us any time to see, correct or delete your information."
  }
] as const

const Block = <M>(h: Html.H<M>, block: Block, key: string) =>
  block._tag === "p"
    ? h.p.key(key).children(block.text)
    : h.ul.key(key).class("policy-list").children(
      block.items.map((item) => h.li.key(item).children(item))
    )

export const PrivacyPolicyPage = Html.component({
  name: "PrivacyPolicyPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Privacy Policy")],
  view: (h) =>
    h.main.class("policy").children(
      h.header.class("policy-hero").attr("data-header-tone", "light").children(
        h.img.attrs({
          src: "/images/leaf-on-skin.webp",
          alt: "",
          decoding: "async"
        }).class("policy-hero-image"),
        h.div.class("policy-hero-copy").children(
          h.p.class("policy-eyebrow mono").children("EADÉN Wellness"),
          h.h1.class("policy-title").children("Privacy Policy"),
          h.p.class("policy-lead").children(
            "What we collect, why, and the choices you have."
          )
        )
      ),
      h.section.class("policy-intro").children(
        h.p.class("policy-intro-text").children(
          "Your trust matters more to us than any data. This policy explains how EADÉN Wellness handles personal information on eadenwellness.com, including your account, your orders and your conversations with Ask EADÉN."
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
          h.h2.class("policy-support-title").children("Privacy questions?"),
          h.p.class("policy-support-text").children(
            "Write to us to access, correct or delete your information, or with any question about this policy."
          ),
          h.a.attr("href", "mailto:hello@eadenwellness.com")
            .class("policy-support-link").children("hello@eadenwellness.com"),
          h.a.attr("href", "tel:+19497761555")
            .class("policy-support-link").children("(949) 776-1555"),
          h.a.attr("href", termsUrl).class("policy-support-terms mono")
            .children("Read our Terms & Conditions"),
          h.a.attr("href", refundPolicyUrl).class("policy-support-terms mono")
            .children("Subscription & Refund Policy")
        )
    )
})
