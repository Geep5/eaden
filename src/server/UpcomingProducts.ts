import { bottleMock, type Product } from "#domain/Product"

// Products created in Shopify but not yet shared with the storefront (their
// sales channel isn't switched on). Until Shopify serves one, the site shows
// it from this copy (the "Product Pages" and "Product Cards" tabs of the
// product copy sheet) as a page that can't be bought yet: no variant, so
// "Coming soon" in place of add to cart. Once Shopify serves a handle, its
// own product replaces the entry. `collections` are Shopify collection
// handles, for the collection filters.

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
    "handle": "tirzepatide-oral",
    "title": "Tirzepatide (Oral)",
    "tagline": "Lean & Lighten (Oral)",
    "summary": "A needle-free tirzepatide format with formulation-specific considerations.",
    "highlights": [
      "Needle-free pill",
      "Dual-agonist molecule",
      "Oral delivery format",
      "Efficacy not established"
    ],
    "headline": "Same ambition. A different way to take it.",
    "description": "For those drawn to needle-free options, this tirzepatide pill brings a different delivery format into the conversation. Tirzepatide itself is well studied as an injection, but oral preparations are a separate formulation question: how the medicine is absorbed—and whether it works reliably—has not been established for oral tirzepatide. The right starting point is an informed conversation with a licensed clinician.",
    "faqs": [
      {
        "question": "What is Tirzepatide (Oral)?",
        "answer": "Oral tirzepatide is a pill formulation containing tirzepatide, a dual GIP/GLP-1 receptor agonist. Unlike approved injectable tirzepatide, oral tirzepatide has not been FDA-approved and equivalent absorption, effectiveness, and safety have not been demonstrated."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Needle-free administration format\n• Contains a molecule studied extensively in injectable form\n• Offers an opportunity to discuss formulation-specific limitations with a clinician\n• Weight-loss or glucose benefits from oral tirzepatide have not been established"
      },
      {
        "question": "Who it’s best for?",
        "answer": "People exploring a needle-free option who want to understand the significant evidence gaps and discuss validated alternatives with their clinician."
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
  },
  {
    "handle": "tb-500",
    "title": "TB-500",
    "tagline": "The Recovery Edit",
    "summary": "An investigational peptide fragment explored in tissue-repair science.",
    "highlights": [
      "Cell migration research",
      "Tissue remodeling",
      "Repair pathways",
      "Preclinical evidence"
    ],
    "headline": "Made for the comeback—starting with a closer look at repair biology.",
    "description": "Recovery is a process, not a switch. TB-500 is a synthetic fragment related to thymosin beta-4 that researchers have studied for its possible involvement in cell movement and tissue-repair signaling. The science is intriguing, but outcomes such as faster injury recovery or better mobility have not been established in human clinical trials.",
    "faqs": [
      {
        "question": "What is TB-500?",
        "answer": "TB-500 commonly refers to a synthetic fragment of thymosin beta-4. It is researched for biological processes associated with cellular migration and wound repair. Research on full-length thymosin beta-4 should not be assumed to prove the effects of TB-500."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Investigational role in cellular migration\n• Preclinical interest in wound-repair pathways\n• Research relevance to tissue remodeling\n• Distinct mechanism from appetite- or metabolism-focused peptides\n• Clinical benefit and safety in people remain uncertain"
      },
      {
        "question": "Who it’s best for?",
        "answer": "People exploring the science of tissue repair who understand that TB-500 is not a proven treatment for sports injuries, tendon problems, or recovery."
      }
    ],
    "collections": [
      "recovery-repair"
    ]
  },
  {
    "handle": "kpv",
    "title": "KPV",
    "tagline": "Calm from Within",
    "summary": "A small peptide explored for inflammatory and barrier signaling.",
    "highlights": [
      "Inflammation research",
      "Gut barrier models",
      "Skin barrier research",
      "Immune signaling"
    ],
    "headline": "Less fire. More curiosity about the body's balance signals.",
    "description": "KPV is a small peptide fragment being studied for the way it interacts with inflammatory pathways. With early research spanning gut and skin models, it sits at the intersection of immune signaling and barrier health. It's a promising research story—not yet a clinically proven solution for inflammation or digestive complaints.",
    "faqs": [
      {
        "question": "What is KPV?",
        "answer": "KPV is a three-amino-acid peptide (lysine-proline-valine) derived from the larger alpha-melanocyte-stimulating hormone sequence. Laboratory and animal studies have investigated its effects on inflammatory signaling, including in intestinal and skin models."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Investigational effects on inflammatory signaling\n• Preclinical research in gut-barrier and intestinal models\n• Preclinical research involving skin inflammation\n• Different scientific focus from tissue-repair peptides\n• Human therapeutic benefits and injection safety are not established"
      },
      {
        "question": "Who it’s best for?",
        "answer": "People interested in the emerging science of inflammation and barrier health; persistent inflammatory or gastrointestinal symptoms deserve clinician evaluation."
      }
    ],
    "collections": [
      "recovery-repair",
      "skin-beauty"
    ]
  },
  {
    "handle": "mots-c",
    "title": "MOTS-C",
    "tagline": "Metabolic Reset (Cellular)",
    "summary": "A mitochondrial peptide at the center of metabolic research.",
    "highlights": [
      "Cellular metabolism",
      "Energy stress response",
      "Glucose research",
      "Exercise adaptation"
    ],
    "headline": "Meet the peptide putting cellular metabolism in the spotlight.",
    "description": "Your cells make constant decisions about energy: when to use it, store it, or respond to stress. MOTS-C is a mitochondria-derived peptide being investigated for its role in metabolic signaling and adaptation. Early findings make it interesting for the future of metabolic research, although claims about fat loss, endurance, or insulin sensitivity in humans remain unproven.",
    "faqs": [
      {
        "question": "What is MOTS-C?",
        "answer": "MOTS-C is a small peptide encoded in mitochondrial DNA. Researchers study how it influences cellular stress-response and energy-regulation pathways; most proposed metabolic and performance benefits come from preclinical research."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Investigational role in metabolic signaling\n• Research interest in cellular responses to energy stress\n• Preclinical links to glucose metabolism\n• Preclinical interest in exercise adaptation\n• Human benefits for fat loss, stamina, and blood sugar are not established"
      },
      {
        "question": "Who it’s best for?",
        "answer": "People exploring emerging mitochondrial and metabolic-health research who want realistic expectations instead of a promised metabolic reset."
      }
    ],
    "collections": [
      "weight-loss-metabolism",
      "longevity-immunity"
    ]
  },
  {
    "handle": "epithalon",
    "title": "Epitalon",
    "tagline": "The Longevity Edit",
    "summary": "An experimental peptide in the science of aging.",
    "highlights": [
      "Cellular aging research",
      "Telomerase studies",
      "Longevity science",
      "Preclinical evidence"
    ],
    "headline": "The longevity conversation, with a little more science and a lot less hype.",
    "description": "Aging is complex—and that's precisely why researchers are interested in epitalon. This synthetic peptide has been explored for its effects on cellular aging-related pathways, including telomerase activity in laboratory settings. It belongs in a thoughtful conversation about longevity research, not as a promise to turn back the clock.",
    "faqs": [
      {
        "question": "What is Epitalon?",
        "answer": "Epitalon (also called epithalon) is a synthetic tetrapeptide investigated in cell and animal studies for potential effects on telomerase-related signaling and other aging-associated processes. Reliable evidence that it extends human lifespan or reverses aging is lacking."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Research interest in aging-related cellular pathways\n• Laboratory investigation of telomerase activity\n• Preclinical research into cellular regulation\n• A distinct research focus from NAD+ metabolism\n• Longer lifespan, better sleep, or rejuvenation in humans has not been established"
      },
      {
        "question": "Who it’s best for?",
        "answer": "Adults curious about the science of cellular aging who want to understand experimental approaches and their limitations."
      }
    ],
    "collections": [
      "sleep-nervous-system",
      "longevity-immunity"
    ]
  },
  {
    "handle": "pt-141",
    "title": "PT-141 (Injectable)",
    "tagline": "Desire & Ignite",
    "summary": "A melanocortin-based approach to sexual desire in eligible women.",
    "highlights": [
      "Sexual desire support",
      "Brain signaling",
      "On-demand treatment",
      "Clinician-guided care"
    ],
    "headline": "A little science behind the spark.",
    "description": "Desire isn't just physical—it also involves signals in the brain. PT-141, also called bremelanotide, activates melanocortin receptors associated with sexual desire. An FDA-approved injectable form has been studied and approved for a specific condition in certain premenopausal women, making this a more targeted conversation than a one-size-fits-all libido promise.",
    "faqs": [
      {
        "question": "What is PT-141 (Injectable)?",
        "answer": "PT-141 is bremelanotide, a melanocortin receptor agonist. FDA-approved injectable bremelanotide is indicated for acquired, generalized hypoactive sexual desire disorder in premenopausal women who meet specific diagnostic criteria. It is not a general sexual-performance enhancer."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Evidence of improved sexual desire in the approved patient population\n• Acts through melanocortin signaling rather than directly on genital blood flow\n• An on-demand injectable treatment in its approved form\n• Benefits outside the approved population are not established\n• Requires assessment of contraindications and side effects"
      },
      {
        "question": "Who it’s best for?",
        "answer": "Eligible premenopausal women with acquired, generalized low sexual desire that causes distress, following clinician evaluation. Not intended for all causes of low libido."
      }
    ],
    "collections": []
  },
  {
    "handle": "pt-141-nasal-spray",
    "title": "PT-141 (Nasal Spray)",
    "tagline": "Desire & Ignite (Nasal)",
    "summary": "A needle-free PT-141 formulation with unproven clinical equivalence.",
    "highlights": [
      "Needle-free spray",
      "Melanocortin pathway",
      "Desire research",
      "Efficacy not established"
    ],
    "headline": "Explore desire, minus the injection—without skipping the details.",
    "description": "PT-141 has a distinctive mechanism tied to desire signaling in the brain. This nasal version introduces a needle-free route, but it should not be assumed to work like the approved injection. Absorption, dose, effectiveness, and safety depend on the specific nasal formulation and require careful clinician review.",
    "faqs": [
      {
        "question": "What is PT-141 (Nasal Spray)?",
        "answer": "PT-141 nasal spray contains bremelanotide delivered intranasally. While injectable bremelanotide has an FDA-approved use for certain premenopausal women, the nasal formulation is not FDA-approved and cannot be assumed to have equivalent clinical effects."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Needle-free route of administration\n• Contains a melanocortin receptor agonist\n• Research interest in centrally mediated sexual desire\n• Nasal absorption and effective dosing are formulation-specific\n• Equivalent libido benefits to approved injections are not established"
      },
      {
        "question": "Who it’s best for?",
        "answer": "People discussing sexual-desire concerns with a clinician who want to understand the potential and important limitations of a non-approved nasal formulation."
      }
    ],
    "collections": []
  },
  {
    "handle": "oxytocin-nasal-spray",
    "title": "Oxytocin (Nasal Spray)",
    "tagline": "The Connection Edit",
    "summary": "A nasal formulation being studied for social and emotional processing.",
    "highlights": [
      "Social signaling",
      "Emotional processing",
      "Bonding research",
      "Effects remain uncertain"
    ],
    "headline": "The chemistry of connection is more complicated—and more fascinating—than a single feeling.",
    "description": "Oxytocin is a hormone involved in bonding, reproduction, and social signaling. Researchers have explored nasal oxytocin for its potential effects on social and emotional processing, but study results are mixed. This formulation belongs in an informed conversation about the science of connection, not a promise of instant closeness or calm.",
    "faqs": [
      {
        "question": "What is Oxytocin (Nasal Spray)?",
        "answer": "Oxytocin is a hormone and neuropeptide produced by the body. Intranasal oxytocin has been studied for effects on social attention and behavior, but results vary across people, settings, and studies; it is not an established treatment for improving relationships or emotional connection."
      },
      {
        "question": "What are the benefits?",
        "answer": "• Involved naturally in social and reproductive physiology\n• Studied for possible effects on social attention and emotional processing\n• Needle-free nasal administration\n• Evidence for reliably improving trust, closeness, mood, or anxiety is inconsistent\n• Individual risks and suitability require clinical review"
      },
      {
        "question": "Who it’s best for?",
        "answer": "Adults exploring a clinician-guided conversation about experimental intranasal oxytocin, with the understanding that it cannot reliably create bonding, trust, or emotional wellbeing."
      }
    ],
    "collections": [
      "sleep-nervous-system"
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
