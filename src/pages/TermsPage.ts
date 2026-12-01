import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"

// The Terms and Conditions, from EADÉN's document of the same name. The
// bracketed placeholders are the document's own, waiting for the legal entity
// name and the effective date.

const effectiveDate = "Effective date: [Month Day, Year]"

const intro: ReadonlyArray<string> = [
  "These Terms govern your use of eadenwellness.com, Ask EADÉN, and the services offered through the site. The site is operated by [legal entity name], doing business as EADÉN Wellness (“EADÉN,” “we,” or “us”). By using the site or placing an order, you agree to these Terms.",
  "Section 19 explains when you and EADÉN agree to resolve disputes through individual binding arbitration and waive the right to a jury trial or class action."
]

const sections: ReadonlyArray<{
  readonly title: string
  readonly paragraphs: ReadonlyArray<string>
}> = [
  {
    "title": "1. About EADÉN Wellness",
    "paragraphs": [
      "We operate the website, manage checkout, and help you connect with independent healthcare professionals and licensed pharmacies. Where a visit is arranged through Rimo Health LLC (“Rimo”), Rimo supplies the technology for intake, scheduling, and communication. Your clinician provides your care. The dispensing pharmacy reviews and fills your prescription. Neither EADÉN nor Rimo practices medicine or dispenses medication."
    ]
  },
  {
    "title": "2. Website information and Ask EADÉN",
    "paragraphs": [
      "Our product pages, educational materials, and AI concierge, Ask EADÉN, provide general information. The concierge can help you navigate the site and understand how a consultation works. Its answers may be incomplete or incorrect. Ask your clinician or pharmacist about symptoms, dosing, interactions, or changes to treatment. Using the site or chatting with Ask EADÉN does not establish a clinician–patient relationship."
    ]
  },
  {
    "title": "3. Eligibility",
    "paragraphs": [
      "You must be at least 18, use your own account, and give accurate information about your identity, residence, and physical location at each visit. Services are available only where the program operates and a clinician is authorized to treat you. If you travel or move, tell your clinician before the visit."
    ]
  },
  {
    "title": "4. Telehealth visits",
    "paragraphs": [
      "Depending on your location and clinical needs, a visit may take place by video, phone, or secure messages that you and your clinician read at different times. Before care begins, you can review the provider’s telehealth disclosures, ask questions, and decide whether to consent. Connection problems may interrupt a visit, and some conditions require a physical exam. Accepting these website Terms does not give consent to medical care.",
      "Your clinician decides whether a remote visit is appropriate and may request more information, lab work, or an in-person exam. You may decline telehealth and seek care in person. If you think you are having a medical emergency, call 911. Do not wait for a portal or chat reply."
    ]
  },
  {
    "title": "5. Prescriptions and pharmacy fulfillment",
    "paragraphs": [
      "An intake, payment, or visit does not guarantee a prescription, a particular medication, or a refill. Your clinician decides what to prescribe, in what dose and quantity, and when to follow up. A licensed pharmacy independently reviews each prescription before dispensing.",
      "Your pharmacy may vary by prescription, location, and availability. Follow the storage instructions on its label. If the shipment is damaged, the label looks wrong, or you have concerns about temperature, ask the pharmacy before using the medication. EADÉN can help you track the order or contact the pharmacy."
    ]
  },
  {
    "title": "6. Treatment risks and follow-up",
    "paragraphs": [
      "Give your clinician a complete health history, including medications, supplements, allergies, and previous reactions. Tell your care team about changes and contact them if you experience side effects. Your clinician or pharmacist can explain the risks and alternatives for your treatment. Individual results vary.",
      "If your clinician recommends a compounded medication, ask why it is appropriate for you and what alternatives are available. Compounded drugs are not FDA-approved. FDA does not evaluate each compounded drug for safety, effectiveness, or quality before it is marketed.",
      "Peptide orders are limited to one unit of each peptide per order. Monthly plans require a new consultation to reorder. Where offered, a three-month GLP-1 package may cover up to three months from one consultation. Your clinician may prescribe less or require earlier follow-up. A billing renewal does not authorize a refill."
    ]
  },
  {
    "title": "7. Prices and recurring payments",
    "paragraphs": [
      "EADÉN is the merchant of record at checkout. Review the price, what it covers, and any consultation fees, shipping charges, and taxes before authorizing payment. Use a payment method you are entitled to use. Discounts exclude cold-chain shipping.",
      "If you choose a subscription, checkout will show the recurring price, billing interval, and how to cancel. Recurring charges begin only with your express agreement and continue on the schedule you accept until you cancel. One-time purchases do not renew. A prepaid package renews only if you separately agree to automatic renewal. We will give you any notice required for renewals or price changes."
    ]
  },
  {
    "title": "8. Cancellations and refunds",
    "paragraphs": [
      "Cancel in your account before your next renewal to stop the next recurring charge. For help, email us at the address in section 21. Cancellation does not reverse a completed visit or recall a prescription already in fulfillment.",
      "Review the cancellation and refund terms shown before you pay, and our Subscription & Refund Policy. All sales are final: we do not offer refunds on consultations, prescriptions, products, or subscription fees once a billing cycle has started. The one exception is an order that arrives broken or damaged, such as a cracked vial; email us with photos as soon as you receive it and we will replace it or refund it. A disclosed consultation fee still applies after a visit even if the clinician does not prescribe. If no medication is prescribed, we will not retain a payment for that medication. For an incorrect or missing order, contact us so we can review it with the pharmacy. Your rights to a legally required refund or to dispute a charge are preserved."
    ]
  },
  {
    "title": "9. Your account",
    "paragraphs": [
      "Keep your login credentials private and contact us promptly if someone uses your account without permission. Keep your contact details and delivery address current so the care team can reach you and the pharmacy can confirm where to send a shipment."
    ]
  },
  {
    "title": "10. Privacy and health information",
    "paragraphs": [
      "Our Privacy Policy explains how we handle information when you browse, use Ask EADÉN, create an account, or pay for an order. Use the clinical intake or secure patient portal to send your medical history or discuss your care. Keep medical details out of the general website chat and ordinary customer-support email.",
      "When you request a visit or prescription, relevant information may be shared with the treating provider, dispensing pharmacy, and service providers that support intake, communication, payment, and fulfillment, as permitted by law. Your medical group and pharmacy maintain their own records under applicable privacy laws. Their privacy notices explain how to request access or corrections. Contact EADÉN for help with site data, or your care team for clinical records.",
      "Where a separate consent or authorization is required, it will be requested for that purpose. Accepting these Terms does not enroll you in promotional texts or emails."
    ]
  },
  {
    "title": "11. Website content and intellectual property",
    "paragraphs": [
      "EADÉN and its licensors own the site content, including our name, logos, photographs, design, and educational materials. Rimo and other technology providers retain their rights in their software. You may use the site for personal, lawful purposes and save materials provided for your own care. Other copying, publication, resale, or commercial use requires the rights holder’s written permission, except as permitted by law.",
      "Photo credit: the backlit leaf on our home page is “Dodonaea viscosa leaf backlit veins” by Forest and Kim Starr, used under the Creative Commons Attribution 3.0 United States license (creativecommons.org/licenses/by/3.0/us)."
    ]
  },
  {
    "title": "12. Prohibited uses",
    "paragraphs": [
      "Do not impersonate another person, submit false information, seek a prescription for someone else, resell products obtained through the site, or interfere with another user’s account or the security of the service. We may suspend access or decline an order if we reasonably suspect fraud, unlawful activity, or a material violation of these Terms."
    ]
  },
  {
    "title": "13. Third-party services",
    "paragraphs": [
      "When you use an independent provider, pharmacy, laboratory, or linked service, that party’s own terms and privacy notices may also apply. Direct questions about a third party’s professional services to that party. EADÉN remains responsible for its own website, checkout, and obligations under these Terms."
    ]
  },
  {
    "title": "14. Website warranties",
    "paragraphs": [
      "To the extent permitted by law, we provide the website and its content “as is” and “as available,” without warranties of merchantability, fitness for a particular purpose, or uninterrupted or error-free access. We cannot promise a particular clinical outcome, product availability, or delivery date. This section preserves warranties and consumer rights that the law makes mandatory."
    ]
  },
  {
    "title": "15. Limits on liability",
    "paragraphs": [
      "Where permitted by law, EADÉN and its officers, employees, agents, and affiliates disclaim liability for indirect, incidental, special, consequential, exemplary, or punitive damages. For covered claims, EADÉN’s total liability is limited to what you paid us for the product or service at issue in the three months before the event.",
      "This limit excludes fraud, willful misconduct, gross negligence, and any liability that cannot legally be limited. It leaves intact your rights against a clinician or pharmacy for its professional services."
    ]
  },
  {
    "title": "16. Indemnification",
    "paragraphs": [
      "Where permitted by law, you will defend and indemnify EADÉN and its officers, employees, agents, and affiliates for third-party claims and reasonable costs, including attorneys’ fees, caused by your fraud, unlawful site use, or intentional misuse of an account or prescription. This excludes losses caused by EADÉN’s own misconduct."
    ]
  },
  {
    "title": "17. Changes to these Terms",
    "paragraphs": [
      "We may update the site, our offerings, or these Terms. We will post the revised Terms and effective date, give notice of material changes, and obtain fresh consent where required. Changes apply prospectively. If you disagree, you may stop using the site and cancel your plan."
    ]
  },
  {
    "title": "18. Governing law",
    "paragraphs": [
      "California law governs these Terms, without regard to its conflict-of-laws rules. You retain any mandatory consumer protections that apply where you live. The Federal Arbitration Act governs the arbitration provision to the extent it applies."
    ]
  },
  {
    "title": "19. Dispute resolution",
    "paragraphs": [
      "For a dispute about the site or a transaction, email us about the issue and the resolution you seek. We will try to resolve it with you informally. Either party may bring an eligible individual claim in small claims court.",
      "For other covered claims, you and EADÉN agree to individual binding arbitration before the American Arbitration Association under its Consumer Arbitration Rules, which govern filing and fees. Both parties waive a jury trial and class proceedings for those claims to the extent permitted by law. You may seek public injunctive relief or other remedies in court where that right cannot be waived. Claims against your clinician or pharmacy for professional care fall outside this agreement."
    ]
  },
  {
    "title": "20. Severability",
    "paragraphs": [
      "If a provision is unenforceable, the remaining Terms continue to apply to the extent permitted by law."
    ]
  },
  {
    "title": "21. Contact",
    "paragraphs": [
      "Email hello@eadenwellness.com for help with these Terms, your account, or a charge. For treatment or medication questions, contact your clinician or the pharmacy on your prescription label."
    ]
  }
]

export const TermsPage = Html.component({
  name: "TermsPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Terms and Conditions")],
  view: (h) =>
    h.main.class("page legal").children(
      h.header.class("legal-header").children(
        h.p.class("legal-eyebrow mono").children("EADÉN Wellness"),
        h.h1.class("legal-title").children("Terms and Conditions"),
        h.p.class("legal-date mono").children(effectiveDate)
      ),
      h.div.class("legal-body").children(
        intro.map((paragraph, index) =>
          h.p.key(`intro-${index}`).class("legal-intro").children(paragraph)
        ),
        sections.map((section) =>
          h.section.key(section.title).class("legal-section").children(
            h.h2.class("legal-heading").children(section.title),
            section.paragraphs.map((paragraph, index) =>
              h.p.key(String(index)).children(paragraph)
            )
          )
        )
      )
    )
})
