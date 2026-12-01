// The Health Guide: short educational articles shown as cards on the home
// page and the product pages, each with its own page at /guide/<slug>.
// Drafted for EADÉN; general information, not medical advice.

export interface GuideSection {
  readonly heading: string
  readonly paragraphs: ReadonlyArray<string>
  // Numbered steps, shown after the paragraphs.
  readonly steps?: ReadonlyArray<string>
}

export interface GuideFaq {
  readonly question: string
  readonly answer: string
}

// `title` is the question people search for where it can be; `description`
// is the one or two sentences search results and link previews show;
// `faqs` are shown at the end of the article and marked up for search.
// `published` is the ISO date behind the display `date`.
export interface GuideArticle {
  readonly slug: string
  readonly title: string
  readonly description: string
  readonly date: string
  readonly published: string
  readonly image: { readonly url: string; readonly alt: string }
  readonly intro: string
  readonly sections: ReadonlyArray<GuideSection>
  readonly faqs: ReadonlyArray<GuideFaq>
}

export const guideArticles: ReadonlyArray<GuideArticle> = [
  {
    slug: "where-to-inject-peptides",
    title: "Where to inject peptides: sites, rotation and avoiding bruises",
    description:
      "The best places for subcutaneous peptide injections (stomach, arms, thighs and the upper buttocks), how to rotate sites, and simple ways to bruise less.",
    date: "Dec 2026",
    published: "2026-12-01",
    image: { url: "/images/guide-arm-extended.webp", alt: "An arm extended against a pale wall" },
    intro:
      "Most peptides are given as subcutaneous injections: a shallow shot into the layer of fat just under the skin. That layer is easy to reach in several places, and using a few of them in turn keeps each spot comfortable. Always follow your provider\u2019s directions and your prescription label.",
    sections: [
      {
        heading: "The main injection sites",
        paragraphs: [
          "Choose an area with a little soft tissue you can gently pinch, away from bone, scars, moles, and visible veins."
        ],
        steps: [
          "Stomach: the most popular site. Stay at least two inches (about two finger widths) away from your belly button, anywhere across the soft area below the ribs and above the hips.",
          "Back of the upper arm: the fleshy area between the shoulder and elbow. It is easier with a helper or by resting your arm against a wall.",
          "Thighs: the front and outer side of the upper thigh, a hand\u2019s width below the hip and above the knee.",
          "Upper outer buttocks: the soft upper outer area, sometimes called the cheeks. Useful when you want to rest your other sites."
        ]
      },
      {
        heading: "Rotate every time",
        paragraphs: [
          "Injecting in exactly the same spot again and again can leave the skin lumpy or firm, and medication may absorb less evenly there. Move at least an inch from your last injection each time, and cycle between areas, for example left stomach, right stomach, left thigh, right thigh. A simple note on your phone makes it easy to keep track."
        ]
      },
      {
        heading: "How to bruise less",
        paragraphs: [
          "A small bruise now and then is normal, especially on the stomach. These habits help:"
        ],
        steps: [
          "Let the alcohol dry completely before you inject.",
          "Hold the skin steady. A gentle pinch is the standard approach. Some people find that pulling the skin taut to one side before inserting the needle, then letting go after the needle is out, leaves fewer bruises on the stomach; ask your provider whether it suits your injections.",
          "Insert the needle in one smooth motion and press the plunger slowly.",
          "Afterwards press lightly with clean gauze for a few seconds. Don\u2019t rub the spot.",
          "A cold pack for a minute before or after can help if you bruise easily."
        ]
      },
      {
        heading: "When to call your provider",
        paragraphs: [
          "Contact your provider about redness or swelling that spreads or lasts more than a couple of days, warmth or pus at the site, a hard lump that doesn\u2019t settle, or large or frequent bruises, particularly if you take blood thinners. Call 911 for trouble breathing, swelling of the face or throat, or a severe allergic reaction."
        ]
      }
    ],
    faqs: [
      {
        question: "What is the best place to inject peptides?",
        answer:
          "For most subcutaneous peptides the stomach, at least two inches from the belly button, is the easiest and most popular site. The back of the upper arm, the thighs, and the upper outer buttocks also work. Follow your provider\u2019s directions for your medication."
      },
      {
        question: "Can I inject in the same spot every time?",
        answer:
          "It\u2019s best not to. Move at least an inch from your last injection and rotate between areas so the skin stays soft and absorption stays even."
      },
      {
        question: "Why do I bruise after injections?",
        answer:
          "The needle can nick a tiny blood vessel under the skin. Letting the alcohol dry, holding the skin steady, injecting slowly, and pressing without rubbing all help. Tell your provider about large or frequent bruises."
      }
    ]
  },
  {
    slug: "how-to-store-peptides",
    title: "How to store peptides at home and when you travel",
    description:
      "How to store peptide vials before and after mixing, how long they last in the fridge, what to avoid, and how to travel with them.",
    date: "Dec 2026",
    published: "2026-12-01",
    image: { url: "/images/guide-serum-swatches.webp", alt: "Two clear golden serum swatches on a blush background" },
    intro:
      "Peptides are delicate molecules. Heat, light, freezing and shaking can all break them down, so how you store them matters as much as how you take them. Your pharmacy label is the final word for your prescription; these are the general rules.",
    sections: [
      {
        heading: "Before mixing",
        paragraphs: [
          "Many peptides arrive as a freeze-dried powder. Keep these vials where the label says, usually in the refrigerator, and away from light. Leave them in their box until you need them."
        ]
      },
      {
        heading: "After mixing, or if it arrived as a liquid",
        paragraphs: [
          "Once a peptide is in liquid form, keep it in the refrigerator, between 36 and 46\u00b0F (2 to 8\u00b0C). Store it upright in its box, toward the back of a shelf rather than in the door, where the temperature swings. Use it within the time on your label; for many mixed peptides that is a few weeks."
        ]
      },
      {
        heading: "What to avoid",
        paragraphs: [],
        steps: [
          "Freezing: never use a vial that has frozen.",
          "Heat and sun: don\u2019t leave vials in a car, by a window, or near the stove.",
          "Shaking: if you need to mix, swirl gently instead.",
          "Anything that looks wrong: don\u2019t use a solution that is cloudy, discolored, or has particles, unless your label says that\u2019s expected. Contact your pharmacy instead."
        ]
      },
      {
        heading: "Traveling with peptides",
        paragraphs: [
          "Carry vials in an insulated case with a cold pack, not touching the pack directly, and keep them in your carry-on rather than checked luggage. Bring your prescription label, or a copy of your prescription, for security."
        ]
      }
    ],
    faqs: [
      {
        question: "Do peptides need to be refrigerated?",
        answer:
          "Most do, especially once mixed or supplied as a liquid: keep them between 36 and 46\u00b0F (2 to 8\u00b0C). Always follow the storage directions on your pharmacy label."
      },
      {
        question: "How long do peptides last after mixing?",
        answer:
          "It depends on the peptide and how it was prepared. Many last a few weeks in the refrigerator. Your label gives the exact time for your prescription."
      },
      {
        question: "What if my peptide was left out or froze?",
        answer:
          "Don\u2019t use a vial that has frozen. If it was left at room temperature, check your label or ask your pharmacy before using it."
      }
    ]
  },
  {
    slug: "tirzepatide-first-month",
    title: "Starting tirzepatide: what to expect in your first month",
    description:
      "What the first four weeks on tirzepatide usually look like: the starting dose, common side effects, how to feel your best, and when to call your provider.",
    date: "Dec 2026",
    published: "2026-12-01",
    image: { url: "/images/guide-sunset-swimmer.webp", alt: "A woman in the sea at sunset, head tipped back" },
    intro:
      "Tirzepatide is a once-weekly medicine that acts on two of the body\u2019s appetite and blood sugar hormones, GIP and GLP-1. Most people notice they feel full sooner and think about food less. The first month is about letting your body adjust gently.",
    sections: [
      {
        heading: "Starting low",
        paragraphs: [
          "On the approved label, tirzepatide starts at 2.5 mg once a week for four weeks. This starting dose is meant to help your body get used to the medicine, not to produce the full effect, so don\u2019t be discouraged if changes are gradual. Your provider decides if and when to increase, usually in 2.5 mg steps at least four weeks apart. Take it on the same day each week."
        ]
      },
      {
        heading: "Common side effects",
        paragraphs: [
          "The most common are nausea, diarrhea, constipation, reduced appetite, and indigestion, and they are often strongest in the days after a dose or a dose increase. For most people they ease as the body adjusts."
        ]
      },
      {
        heading: "Feeling your best",
        paragraphs: [],
        steps: [
          "Eat smaller meals and stop when you feel satisfied, not full.",
          "Go easy on rich, fried, and very sugary foods, which can worsen nausea.",
          "Drink water steadily through the day.",
          "Make protein a part of each meal, and keep moving, to help protect muscle.",
          "Keep a short note of how you feel to share with your provider."
        ]
      },
      {
        heading: "When to call your provider",
        paragraphs: [
          "Contact your provider right away for severe stomach pain that doesn\u2019t go away (with or without vomiting), signs of dehydration, pain in the upper right abdomen, or symptoms of low blood sugar if you also take insulin or a sulfonylurea. Tirzepatide isn\u2019t for people with a personal or family history of medullary thyroid cancer or MEN 2, or during pregnancy. Compounded tirzepatide is not FDA-approved."
        ]
      }
    ],
    faqs: [
      {
        question: "What is the starting dose of tirzepatide?",
        answer:
          "On the approved label it is 2.5 mg once a week for four weeks. Your provider sets your dose and decides when to increase it."
      },
      {
        question: "How soon will I notice results?",
        answer:
          "Many people notice a smaller appetite in the first weeks. The starting dose is for adjustment, so larger changes usually come with time and the dose your provider settles on."
      },
      {
        question: "What if I miss a weekly dose?",
        answer:
          "For the approved medicine, a missed dose can be taken within four days; after that, skip it and take the next one on your usual day. Check with your provider for your prescription."
      }
    ]
  },
  {
    slug: "tirzepatide-injection-vs-oral",
    title: "Tirzepatide injection vs oral: what\u2019s the difference?",
    description:
      "How injectable and oral tirzepatide compare: how each is taken, what the research covers, how the body absorbs them, and how to choose with your provider.",
    date: "Dec 2026",
    published: "2026-12-01",
    image: { url: "/images/guide-sunlit-face.webp", alt: "A face crossed by a band of warm sunlight" },
    intro:
      "Tirzepatide is best known as a once-weekly injection, and oral forms are now prepared by compounding pharmacies for people who\u2019d rather avoid needles. Here is how they compare.",
    sections: [
      {
        heading: "The injection",
        paragraphs: [
          "Injectable tirzepatide is the form studied in the large clinical trials and the form in FDA-approved medicines. It\u2019s taken once a week with a fine needle under the skin, and its dosing and effects are well documented."
        ]
      },
      {
        heading: "Oral tirzepatide",
        paragraphs: [
          "Oral tirzepatide is a compounded formulation, usually taken under the tongue or swallowed, often daily. It is not FDA-approved. Peptides are partly broken down in the digestive system, so less reaches the bloodstream and doses aren\u2019t the same as for the injection. There is far less research on oral forms."
        ]
      },
      {
        heading: "Choosing between them",
        paragraphs: [
          "The injection offers the strongest evidence and once-a-week simplicity. The oral form offers a needle-free routine. Your provider will weigh your goals, your health history, and how you feel about injections, and recommend what fits you."
        ]
      }
    ],
    faqs: [
      {
        question: "Is oral tirzepatide as effective as the injection?",
        answer:
          "The large trials studied the injection, so its effects are best understood. Oral forms are absorbed less efficiently and have much less research behind them."
      },
      {
        question: "Is oral tirzepatide FDA-approved?",
        answer:
          "No. Oral tirzepatide is prepared by compounding pharmacies; compounded medicines are not FDA-approved."
      },
      {
        question: "Can I switch from oral to injectable tirzepatide?",
        answer:
          "Often, yes, but doses aren\u2019t interchangeable. Your provider will set a new dose and schedule if you switch."
      }
    ]
  },
  {
    slug: "ghk-cu-for-skin",
    title: "GHK-Cu for skin: what the copper peptide does",
    description:
      "What GHK-Cu, the copper peptide, is, what research suggests it does for skin, how to use a GHK-Cu cream, and what to pair it with.",
    date: "Dec 2026",
    published: "2026-12-01",
    image: { url: "/images/guide-dewy-face.webp", alt: "A woman with dewy skin, eyes closed in the sun" },
    intro:
      "GHK-Cu is a small peptide bound to copper that occurs naturally in the body, in blood, saliva, and urine. Levels are higher when we\u2019re young and fall with age, which is part of why it has become a favorite in skin care.",
    sections: [
      {
        heading: "What it may do for skin",
        paragraphs: [
          "In laboratory work, GHK-Cu signals skin cells involved in repair and renewal, including those that make collagen and elastin. Small studies of creams and serums have reported smoother texture, better firmness, and fewer visible fine lines. The research is promising but modest, and results vary from person to person."
        ]
      },
      {
        heading: "How to use a GHK-Cu cream",
        paragraphs: [],
        steps: [
          "Apply to clean, dry skin, usually in the evening.",
          "Use the amount and schedule on your label; many routines use it five days a week with two days off.",
          "Patch test first on a small area if your skin is sensitive.",
          "Follow with sunscreen in the morning, as with any renewal routine."
        ]
      },
      {
        heading: "What to pair it with, and what not to",
        paragraphs: [
          "It sits well with gentle cleansers, hyaluronic acid, and plain moisturizers. Many routines keep it separate from strong acids and vitamin C serums, using those at a different time of day. Ask your provider if you also use prescription retinoids."
        ]
      }
    ],
    faqs: [
      {
        question: "What does GHK-Cu do for skin?",
        answer:
          "Research suggests it signals skin repair and supports collagen and elastin, and small studies report smoother, firmer-looking skin with fewer visible fine lines."
      },
      {
        question: "How long does GHK-Cu take to work?",
        answer:
          "Skin renews over weeks, so most studies look at results after about 8 to 12 weeks of regular use."
      },
      {
        question: "Can I use GHK-Cu with vitamin C or retinol?",
        answer:
          "Many routines separate GHK-Cu from strong acids and vitamin C, using them at different times of day. Check with your provider if you use prescription retinoids."
      }
    ]
  }
,
  {
    slug: "your-first-injection",
    title: "Your first injection, made simple",
    description:
      "How to give your first peptide injection: what to set out, where to inject, step-by-step technique, and what\u2019s normal afterwards.",
    date: "Nov 2026",
    published: "2026-11-20",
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
    ],
    faqs: [
      {
        question: "Does a peptide injection hurt?",
        answer:
          "Most people feel a quick pinch. Subcutaneous needles are very fine and short, and injecting slowly into a pinched fold of skin usually keeps it comfortable."
      },
      {
        question: "How do I know I injected correctly?",
        answer:
          "The full dose went in, the needle stayed under the skin until the plunger was down, and there is little or no leaking afterwards. A small bead of fluid or a dot of blood is common and harmless."
      },
      {
        question: "What if I see a small bruise?",
        answer:
          "Small bruises are common and fade within days. Pressing gently, not rubbing, and rotating sites helps. Tell your provider about bruises that are large, painful, or keep appearing."
      }
    ]
  },
  {
    slug: "peptides-in-plain-english",
    title: "Peptides, in plain English",
    description:
      "What peptides are, how they work as messengers in the body, and why peptide therapies are prescribed and guided by a licensed provider.",
    date: "Nov 2026",
    published: "2026-11-20",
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
    ],
    faqs: [
      {
        question: "Are peptides the same as steroids?",
        answer:
          "No. Peptides are short chains of amino acids that act as signals; anabolic steroids are hormones built on a cholesterol structure. They work in different ways."
      },
      {
        question: "Are peptides natural?",
        answer:
          "Your body makes thousands of peptides. Peptide therapies use copies or close variations of natural signals, made in a lab and prepared by a licensed pharmacy."
      },
      {
        question: "Do I need a prescription?",
        answer:
          "Yes. The peptides we offer are prescription treatments: a licensed provider reviews your health history and goals before anything is approved."
      }
    ]
  },
  {
    slug: "nad-explained",
    title: "NAD+, explained",
    description:
      "What NAD+ is, why it falls with age, what research shows so far about NAD+ injections, and how to decide whether it\u2019s right for you.",
    date: "Nov 2026",
    published: "2026-11-20",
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
    ],
    faqs: [
      {
        question: "What does NAD+ do in the body?",
        answer:
          "It helps your cells turn food into usable energy and supports the enzymes cells use for maintenance and repair."
      },
      {
        question: "Do NAD+ levels drop with age?",
        answer:
          "Studies show NAD+ levels tend to decline with age, which is why it is a popular subject in longevity research."
      },
      {
        question: "Is there strong evidence for NAD+ injections?",
        answer:
          "Not yet. Much of the encouraging research is in the lab or in animals, and human studies are early. Your provider can explain what it may and may not do for you."
      }
    ]
  },
  {
    slug: "from-prescription-to-your-door",
    title: "From prescription to your door",
    description:
      "What happens after you order with EAD\u00c9N: medical review, preparation at a licensed U.S. pharmacy, discreet temperature-conscious shipping, and ongoing support.",
    date: "Nov 2026",
    published: "2026-11-20",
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
    ],
    faqs: [
      {
        question: "How long does it take to get my order?",
        answer:
          "After your provider approves your prescription, the pharmacy prepares and ships it. You\u2019ll get tracking as soon as it leaves the pharmacy."
      },
      {
        question: "Is the packaging discreet?",
        answer:
          "Yes. Orders ship in plain packaging, temperature-regulated when the medication needs it."
      },
      {
        question: "What if my order arrives damaged?",
        answer:
          "Email us with photos as soon as it arrives and we\u2019ll replace or refund it. Please don\u2019t use a damaged product."
      }
    ]
  }
]
