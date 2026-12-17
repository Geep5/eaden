import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema } from "effect"
import {
  aboutUrl,
  guideIndexUrl,
  privacyUrl,
  refundPolicyUrl,
  scienceUrl,
  shopUrl,
  telehealthConsentUrl,
  termsUrl
} from "../routes.ts"
import { Newsletter } from "../services/Newsletter.ts"
import { Logo } from "./Logo.ts"
import { RevealOnView } from "./RevealOnView.ts"

// The footer from every frame: wordmark and line, Explore links, contact
// details and the newsletter field.

const Status = Schema.Literals([
  "Idle",
  "Submitting",
  "Subscribed",
  "Failed",
  "NotConfigured"
])

export const SiteFooterMessage = UiSchema.TaggedEnum({
  UpdatedEmail: { value: Schema.String },
  SubmittedNewsletter: {},
  SucceededSubscribe: {},
  FailedSubscribe: { reason: Schema.Literals(["NotConfigured", "Failed"]) }
})

export class Subscribe extends Command.Service<Subscribe>()(
  "newsletter/Subscribe",
  {
    args: { email: Schema.String },
    success: SiteFooterMessage
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const newsletter = yield* Newsletter
      return ({ email }) =>
        newsletter.subscribe(email).pipe(
          Effect.match({
            onSuccess: () => SiteFooterMessage.SucceededSubscribe(),
            onFailure: (error) =>
              SiteFooterMessage.FailedSubscribe({ reason: error.reason })
          })
        )
    })
  )
}

const statusText: Readonly<Record<typeof Status.Type, string>> = {
  Idle: "",
  Submitting: "Subscribing…",
  Subscribed: "Thank you. You’re on the list.",
  Failed: "That didn’t go through. Please try again.",
  NotConfigured: "Newsletter signup isn’t open yet."
}

// The provider and states notices Rimo requires on every page (Rimo Brand
// Onboarding Checklist, November 2026, page 2), word for word, plus EADÉN's
// own closing line on 503A pharmacies.
const footerNotices = [
  {
    title: "Medical provider partners",
    text:
      "We are partnered with The Network Health (thenetworkhealth.com), an independent telehealth medical group whose providers are licensed in the states where we offer care. We work exclusively with licensed U.S. pharmacies that meet rigorous regulatory and quality standards. Our pharmacy partners include EPIQ Scripts, Foothills Pharmacy, and Emerald Compounding Pharmacy. Every pharmacy in our network is licensed in the states where it dispenses, accredited by the National Association of Boards of Pharmacy (NABP), board-certified, and LegitScript-approved. All prescriptions are filled and shipped by these licensed U.S. pharmacies in compliance with applicable state and federal law. We work only with 503A compounding pharmacies."
  },
  {
    title: "States served",
    text:
      "Our telehealth services are available to patients located in all 50 U.S. states and the District of Columbia. All consultations are conducted by licensed U.S. healthcare providers, and all prescriptions are dispensed by licensed U.S. pharmacies. Treatment is only provided where clinically appropriate and permitted by applicable state and federal law. Availability of specific medications may vary by state based on state regulations and provider licensure. Asynchronous (online questionnaire) care is available in the following 44 states: AK, AL, AR, AZ, CA, CO, CT, DE, FL, GA, HI, IA, ID, IL, IN, KY, MA, MD, ME, MI, MN, MO, MT, NC, ND, NE, NH, NJ, NV, NY, OH, OK, OR, PA, SC, SD, TN, TX, UT, VA, VT, WA, WI, WY. A live (synchronous) consultation with a provider is required before treatment in these 7 jurisdictions: District of Columbia (DC), Kansas (KS), Louisiana (LA), Mississippi (MS), New Mexico (NM), Rhode Island (RI), West Virginia (WV)."
  }
] as const

export const SiteFooterNoDeps = Html.component({
  name: "SiteFooter",
  model: Schema.Struct({ email: Schema.String, status: Status }),
  message: SiteFooterMessage,
  restore: (model) => ({ ...model, status: "Idle" as const })
}).make({
  init: () => ({ email: "", status: "Idle" }),
  update: {
    UpdatedEmail: ($, { value }) => $.evolve({ email: value }),
    SubmittedNewsletter: ($) =>
      $.model.status === "Submitting" || $.model.email.trim() === ""
        ? $.model
        : $.evolve({ status: "Submitting" }).run(
          Subscribe.make({ email: $.model.email.trim() })
        ),
    SucceededSubscribe: ($) => $.evolve({ email: "", status: "Subscribed" }),
    FailedSubscribe: ($, { reason }) => $.evolve({ status: reason })
  },
  view: (h, model) =>
    h.footer.class("site-footer").children(
      h.div.class("site-footer-brand").onMount(RevealOnView()).children(
        Logo(h),
        h.p("The body’s intelligence remembered.", h.br, "Restored. Enhanced.")
      ),
      h.nav.class("site-footer-column").attr("aria-label", "Explore").children(
        h.h2.class("site-footer-heading mono").children("Explore"),
        h.ul(
          h.li(h.a.attr("href", shopUrl()).children("Products")),
          h.li(h.a.attr("href", scienceUrl).children("Science")),
          h.li(h.a.attr("href", aboutUrl).children("About")),
          h.li(h.a.attr("href", guideIndexUrl).children("Peptide Wisdom")),
          h.li(
            h.a.attr("href", "mailto:hello@eadenwellness.com").children(
              "Contact"
            )
          ),
          h.li(h.a.attr("href", termsUrl).children("Terms & Conditions")),
          h.li(
            h.a.attr("href", refundPolicyUrl).children(
              "Subscription & Refund Policy"
            )
          ),
          h.li(h.a.attr("href", privacyUrl).children("Privacy Policy")),
          h.li(
            h.a.attr("href", telehealthConsentUrl).children(
              "Telehealth Consent"
            )
          )
        )
      ),
      h.div.class("site-footer-column").children(
        h.h2.class("site-footer-heading mono").children("Find us"),
        h.address(
          h.p("Santa Monica, CA"),
          h.p(
            h.a.attr("href", "tel:+19497761555").children("(949) 776-1555"),
            h.br,
            h.a.attr("href", "mailto:hello@eadenwellness.com").children(
              "hello@eadenwellness.com"
            )
          )
        )
      ),
      h.form.class("site-footer-newsletter")
        .attr("novalidate", "")
        .on("submit", SiteFooterMessage.SubmittedNewsletter(), {
          preventDefault: true
        })
        .children(
          h.label.attr("for", "newsletter-email").children(
            "Subscribe to our newsletter for the latest news and updates"
          ),
          h.div.class("site-footer-field").children(
            h.input.attrs({
              id: "newsletter-email",
              type: "email",
              name: "email",
              autocomplete: "email",
              placeholder: "Email address",
              required: ""
            })
              .value(model.email)
              .on("input", ({ value }) =>
                SiteFooterMessage.UpdatedEmail({ value })),
            h.button.attrs({ type: "submit", "aria-label": "Subscribe" })
              .prop("disabled", model.status === "Submitting")
              .children(
                h.svg.attrs({
                  viewBox: "0 0 20 20",
                  fill: "none",
                  stroke: "currentColor",
                  "stroke-width": "1.3",
                  "aria-hidden": "true"
                }).children(h.path.attr("d", "M3 10h13M11 4.5 16.5 10 11 15.5"))
              )
          ),
          h.p.class("site-footer-status").attrs({
            role: "status",
            "aria-live": "polite"
          }).children(statusText[model.status])
        ),
      h.div.class("site-footer-legal").children(
        footerNotices.map(({ title, text }) =>
          h.p.key(title).children(h.strong(`${title}: `), text)
        ),
        h.p(
          "Compounded medications are not FDA-approved and have not been evaluated by the FDA for safety, effectiveness, or quality."
        )
      )
    )
})

export const SiteFooter = SiteFooterNoDeps.pipe(
  Component.provide(Subscribe.layer)
)
