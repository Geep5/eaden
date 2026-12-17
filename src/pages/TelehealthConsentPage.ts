import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"

// The Consent to Telehealth, from the brand telehealth consent template with
// its placeholders filled in, in the Terms and Conditions' layout.

const paragraphs: ReadonlyArray<string> = [
  "Telehealth is a mode of delivering health care services via communication technologies to facilitate diagnosis, consultation, treatment, education, care management, and self management of a patient's healthcare. The purpose of this consent form (\"Consent\") is to provide you with information about telehealth and to obtain your informed consent to the use of telehealth in the delivery of healthcare and/or mental health services to you by physicians, physician assistants, nurse practitioners, registered dietitians, and/or mental health professionals (\"Providers\") using the online platform operated by EADÉN Wellness at eadenwellness.com (the \"Service\"). In this Consent, the terms \"you\" and \"yours\" refer to the person using the Service. The Service is available only to adults 18 years of age or older."
]

export const TelehealthConsentPage = Html.component({
  name: "TelehealthConsentPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Telehealth Consent")],
  view: (h) =>
    h.main.class("page legal").children(
      h.header.class("legal-header").children(
        h.p.class("legal-eyebrow mono").children("EADÉN Wellness"),
        h.h1.class("legal-title").children("Consent to Telehealth")
      ),
      h.div.class("legal-body").children(
        paragraphs.map((paragraph, index) =>
          h.p.key(String(index)).class("legal-intro").children(paragraph)
        ),
        h.p.class("legal-intro").children(
          "Questions about this Consent or your privacy: EADÉN, Inc., ",
          h.a.attr("href", "mailto:hello@eadenwellness.com").children(
            "hello@eadenwellness.com"
          ),
          "."
        )
      )
    )
})
