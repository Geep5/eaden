// The Health Guide: short educational articles shown as cards on the home
// page and the product pages, each with its own page at /guide/<slug>.
// Drafted for EADÉN; general information, not medical advice.

export interface GuideSection {
  readonly heading: string
  readonly paragraphs: ReadonlyArray<string>
  // Numbered steps, shown after the paragraphs.
  readonly steps?: ReadonlyArray<string>
}

export interface GuideArticle {
  readonly slug: string
  readonly title: string
  readonly date: string
  readonly image: { readonly url: string; readonly alt: string }
  readonly intro: string
  readonly sections: ReadonlyArray<GuideSection>
}

export const guideArticles: ReadonlyArray<GuideArticle> = [
  {
    slug: "your-first-injection",
    title: "Your first injection, made simple",
    date: "Nov 2026",
    image: { url: "/images/guide-eye-soft.webp", alt: "A calm, lowered gaze in warm light" },
    intro:
      "A first injection can feel like a big step. Most peptide injections are subcutaneous, a shallow shot into the fatty layer just under the skin, and with a little preparation they become a quick, calm part of your routine. Always follow the directions from your provider and the label on your prescription; this guide only walks through the general idea.",
    sections: [
      {
        heading: "Before you begin",
        paragraphs: [
          "Choose a clean, well-lit spot and set out everything you need: your vial, a new syringe, alcohol pads, and a sharps container. Check the label for your name, the medication, and your dose, and look at the date. Wash your hands with soap and water."
        ]
      },
      {
        heading: "Step by step",
        paragraphs: [],
        steps: [
          "Wipe the rubber top of the vial with an alcohol pad and let it dry.",
          "Draw up the dose your provider prescribed, then tap the syringe gently and push out any air bubbles.",
          "Pick a site with some soft tissue, such as the belly about two inches from the navel, the front of the thigh, or the back of the upper arm.",
          "Clean the site with a fresh alcohol pad and let it dry.",
          "Pinch the skin lightly, insert the needle at the angle your provider showed you, and press the plunger slowly.",
          "Withdraw the needle, release the skin, and press gently with a clean pad if needed. Don't rub."
        ]
      },
      {
        heading: "Afterwards",
        paragraphs: [
          "Place the used syringe straight into your sharps container; never reuse or share needles. Rotate your injection sites from dose to dose so the skin stays comfortable, and store your vial as the label directs.",
          "A little redness or tenderness at the site is common and usually fades quickly. If you notice anything that worries you, such as swelling that spreads, a rash, or trouble breathing, contact your provider, or call 911 in an emergency."
        ]
      }
    ]
  },
  {
    slug: "peptides-in-plain-english",
    title: "Peptides, in plain English",
    date: "Nov 2026",
    image: { url: "/images/guide-oil-gold-white.webp", alt: "Golden oil bubbles drifting on white" },
    intro:
      "Peptides are short chains of amino acids, the same building blocks that make up proteins. Your body already makes thousands of them, and many act as messengers, carrying signals from one set of cells to another.",
    sections: [
      {
        heading: "Messengers, not building materials",
        paragraphs: [
          "Where a protein is a long, folded chain that often does structural work, a peptide is short and usually acts as a signal. Insulin is a familiar example. Others help regulate appetite, repair, sleep, and inflammation."
        ]
      },
      {
        heading: "How peptide therapies work",
        paragraphs: [
          "Peptide therapies use copies or close variations of these natural signals to support a specific process, such as metabolism, recovery, or skin renewal. Some are approved medicines with large clinical trials behind them; others are still being studied, and the strength of the evidence varies a great deal from one peptide to the next."
        ]
      },
      {
        heading: "Why a provider is involved",
        paragraphs: [
          "Because each peptide works differently and isn't right for everyone, the ones we offer are prescribed. A licensed provider reviews your health history, medications, and goals before anything is approved, and may recommend a different option or none at all."
        ]
      }
    ]
  },
  {
    slug: "nad-explained",
    title: "NAD+, explained",
    date: "Nov 2026",
    image: { url: "/images/guide-oil-liquid-forms.webp", alt: "Pale gold liquid in soft light" },
    intro:
      "NAD+, nicotinamide adenine dinucleotide, is a coenzyme found in every living cell. It helps turn the food you eat into usable energy and supports the enzymes your cells use for everyday maintenance and repair.",
    sections: [
      {
        heading: "Why it gets attention",
        paragraphs: [
          "NAD+ levels tend to fall with age, which has made it a popular subject in longevity research. Scientists are studying whether raising NAD+ can support energy, metabolism, and healthy aging."
        ]
      },
      {
        heading: "What the research shows so far",
        paragraphs: [
          "Much of the encouraging work comes from laboratory and animal studies. Human research is still early, and clear benefits from NAD+ injections for energy, focus, or longevity have not been established. That's worth knowing before you start."
        ]
      },
      {
        heading: "Is it right for you?",
        paragraphs: [
          "Your provider will look at your health history and goals, explain what NAD+ may and may not do, and decide whether it's a reasonable option for you."
        ]
      }
    ]
  },
  {
    slug: "from-prescription-to-your-door",
    title: "From prescription to your door",
    date: "Nov 2026",
    image: { url: "/images/guide-oil-gold-dish.webp", alt: "Golden serum with bubbles in a glass dish" },
    intro:
      "Every EADÉN order goes through the same careful steps between your checkout and your doorstep. Here's what happens along the way.",
    sections: [
      {
        heading: "1. Medical review",
        paragraphs: [
          "After you order, you complete a questionnaire about your health history, medications, and goals. A licensed provider reviews it and approves your selection, suggests an adjustment, or lets you know it isn't the right fit."
        ]
      },
      {
        heading: "2. Preparation at a licensed pharmacy",
        paragraphs: [
          "Approved prescriptions are prepared by a licensed U.S. compounding pharmacy chosen for its credentials and quality practices. Certificates of Analysis are reviewed to verify purity, potency, and identity."
        ]
      },
      {
        heading: "3. Packed and shipped",
        paragraphs: [
          "Your order ships discreetly, in temperature-regulated packaging when the medication needs it, together with syringes, alcohol pads, and clear directions."
        ]
      },
      {
        heading: "4. Ongoing support",
        paragraphs: [
          "Questions about your treatment go to your provider or the pharmacy on your label. For anything about your order or account, email hello@eadenwellness.com."
        ]
      }
    ]
  }
]
