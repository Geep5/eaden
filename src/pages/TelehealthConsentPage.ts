import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"

// The Consent to Telehealth, from the brand telehealth consent template
// (Kimbele's Google Doc) with its placeholders filled in: no affiliated
// provider entities, and the privacy officer reached by email only. In the
// Terms and Conditions' layout.

const paragraphs: ReadonlyArray<string> = [
  "Telehealth is a mode of delivering health care services via communication technologies to facilitate diagnosis, consultation, treatment, education, care management, and self management of a patient's healthcare. The purpose of this consent form (\"Consent\") is to provide you with information about telehealth and to obtain your informed consent to the use of telehealth in the delivery of healthcare and/or mental health services to you by physicians, physician assistants, nurse practitioners, registered dietitians, and/or mental health professionals (\"Providers\") using the online platform operated by EADÉN Wellness at eadenwellness.com (the \"Service\"). In this Consent, the terms \"you\" and \"yours\" refer to the person using the Service. The Service is available only to adults 18 years of age or older.",
  "You are reviewing and acknowledging this Telehealth Consent because you are seeking Services from The Network Health or one of its affiliated professional entities, as identified to you at the time of your visit (the \"Treating PC\"). The Treating PC, together with any other professional corporation, professional association, or similar professional entity that is affiliated with, managed by, contracted by, or provides services in connection with The Network Health, are collectively referred to herein as the \"Practice.\" You are utilizing telehealth technologies facilitated through the EADÉN Wellness website, mobile applications, or related web technologies (collectively, the \"Platform\"). This Telehealth Consent supplements but does not modify or supersede any Terms of Service, Privacy Policy, or Notice of Privacy Practices of your Treating PC, EADÉN Wellness, or other healthcare providers offering services via the Platform.",
  "By clicking \"I consent,\" or by clicking a related box, you agree that you have reviewed this Telehealth Consent or had it explained to you, that you understand the risks and limitations of using telehealth technologies, that you have been given the opportunity to ask questions and that such questions have been answered to your satisfaction, that you have been given the opportunity to exercise your opt out rights where appropriate, and that you consent to receiving the Services from licensed health care providers employed by or contracted with the Practice (\"Providers\") who are located at sites remote from you. If you would like to speak to our privacy team, please use the privacy contact information provided to you by your Treating PC at the time of your visit. If such contact information is unavailable, you may contact the Privacy Officer, EADÉN, Inc., by email at hello@eadenwellness.com."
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
        )
      )
    )
})
