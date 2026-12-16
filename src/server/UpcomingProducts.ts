import { bottleMock, type Product } from "#domain/Product"

// Launch products created in Shopify but not yet shared with the storefront
// (their sales channel isn't switched on). Until Shopify serves one, the site
// shows it from this copy (the "Product Pages" and "Product Cards" tabs of
// the product copy sheet), with no variant and so no price; "Get Started"
// still opens its intake. Once Shopify serves a handle, its own product
// replaces the entry. `collections` are Shopify collection handles, for the
// collection filters.

const entries = [
  {
    "handle": "tirzepatide",
    "title": "Tirzepatide (Injectable)",
    "tagline": "Lean & Lighten (Essential)",
    "summary": "Dual-action support for appetite and weight management.",
    "highlights": [
      "Appetite regulation",
      "Weight management",
      "Blood sugar support",
      "GIP + GLP-1 action"
    ],
    "headline": "Your starter pack for a lighter, more balanced approach to weight management.",
    "description": "Some journeys need more than willpower. Tirzepatide works with two hormone-signaling pathways involved in hunger, fullness, and blood sugar regulation. Alongside nourishing habits and individualized care, it can make weight management feel less like a constant negotiation with your appetite and more like a sustainable plan.",
    "faqs": [
      {
        "question": "What is Tirzepatide (Injectable)?",
        "answer": "Tirzepatide is a once-weekly injectable medicine that activates GIP and GLP-1 receptors. These pathways help regulate appetite, food intake, and glucose metabolism. FDA-approved tirzepatide products are available for specific medical indications; eligibility depends on the product and an individual's health profile."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Clinically demonstrated weight reduction in eligible adults\n• Helps reduce appetite and food intake\n• Supports blood sugar regulation\n• Works on both GIP and GLP-1 pathways\n• Can complement long-term nutrition and movement habits"
      },
      {
        "question": "Who it’s best for?",
        "answer": "Adults seeking medical support for weight management who meet prescribing criteria and want an evidence-based, clinician-guided approach—not a quick fix."
      }
    ],
    "collections": [
      "weight-loss-metabolism"
    ]
  },
  {
    "handle": "nad",
    "title": "NAD+",
    "tagline": "Fountain of Youth",
    "summary": "A cellular coenzyme at the heart of energy and repair pathways.",
    "highlights": [
      "Cellular energy",
      "Metabolic pathways",
      "DNA repair biology",
      "Cellular signaling"
    ],
    "headline": "Your reset for the energy systems working behind the scenes.",
    "description": "Everyday life asks a lot of your cells. NAD+ is a coenzyme your body uses to convert nutrients into energy and support essential cellular maintenance processes. It's a fascinating part of the longevity conversation—though the real-world benefits of NAD+ injections for energy, focus, and aging are still being studied.",
    "faqs": [
      {
        "question": "What is NAD+?",
        "answer": "NAD+ (nicotinamide adenine dinucleotide) is a coenzyme found in virtually every living cell. It participates in energy metabolism and is used by enzymes involved in DNA repair and cellular signaling. NAD+ injections are distinct from the body's naturally occurring NAD+; clinical outcomes from supplementation are not established."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Essential role in cellular energy metabolism\n• Participates in DNA-maintenance pathways\n• Involved in cellular signaling and metabolic function\n• Active area of research in aging biology\n• Claims of improved fatigue, focus, or longevity from injections remain unproven"
      },
      {
        "question": "Who it’s best for?",
        "answer": "Adults curious about cellular health and longevity research who want an evidence-aware discussion of NAD+ administration, rather than an assurance of anti-aging effects."
      }
    ],
    "collections": [
      "longevity-immunity"
    ]
  },
  {
    "handle": "bpc-157",
    "title": "BPC-157",
    "tagline": "Repair & Recover",
    "summary": "An investigational peptide explored for tissue and gut repair.",
    "highlights": [
      "Tissue repair research",
      "Gut barrier research",
      "Recovery pathways",
      "Preclinical evidence"
    ],
    "headline": "Your recovery conversation starts with the science of repair.",
    "description": "When training, strain, or setbacks put recovery in focus, BPC-157 is a peptide that has attracted attention for its effects on tissue-healing pathways in early research. Scientists are exploring its relationship to muscle, tendon, and gastrointestinal repair—but meaningful benefits and safety in people have not yet been established.",
    "faqs": [
      {
        "question": "What is BPC-157?",
        "answer": "BPC-157 is a synthetic peptide studied largely in laboratory and animal models for potential effects on tissue repair, blood-vessel signaling, and gastrointestinal injury. It is not an FDA-approved treatment for injuries or gut conditions."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Investigational research on tissue-repair pathways\n• Preclinical studies involving tendon and muscle healing\n• Preclinical interest in gastrointestinal tissue protection\n• Potential inflammatory-signaling effects under study\n• Faster recovery or injury healing in humans has not been established"
      },
      {
        "question": "Who it’s best for?",
        "answer": "People interested in understanding emerging recovery-peptide research; those with injury or digestive symptoms should seek an established diagnosis and treatment plan."
      }
    ],
    "collections": [
      "recovery-repair"
    ]
  }
] as const

export const upcoming: ReadonlyArray<{
  readonly product: Product
  readonly collections: ReadonlyArray<string>
}> = entries.map(({ collections, ...entry }) => {
  const image = bottleMock(entry.handle, entry.title)
  return {
    product: {
      ...entry,
      price: { amount: "249.00", currencyCode: "USD" },
      image,
      variantId: null,
      availableForSale: false,
      // A taller render of the same bottle (its file name plus `-page`),
      // sized for the page's gallery panel.
      images: image === null
        ? []
        : [{
          ...image,
          url: image.url.replace(/\.webp$/, "-page.webp"),
          width: 996,
          height: 1245
        }],
      rating: null,
      galleryCaptions: [],
      results: null,
      story: null
    },
    collections
  }
})
