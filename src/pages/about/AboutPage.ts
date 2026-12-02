import { RevealOnView } from "#components/RevealOnView"
import { Head } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { askEadenUrl, shopUrl } from "../../routes.ts"

// About EADÉN: one idea carried top to bottom. The body already knows how to
// heal; peptides are its signals; a signal only works if it is pure. Each
// section answers one reason people hesitate (does it work with my body, is
// it pure, who makes it, is it safe for me, what am I paying for) and fades
// in as it scrolls into view (RevealOnView; see about.css). Dark bands mark
// themselves `data-header-tone="light"` so the header turns white over them.

const proofs = [
  {
    number: "01",
    title: "Purity",
    text: "Tested to confirm the vial holds the peptide and nothing else."
  },
  {
    number: "02",
    title: "Potency",
    text: "Strength checked against the label, so every dose is the dose you expect."
  },
  {
    number: "03",
    title: "Identity",
    text: "Amino acid sequence verified, so the molecule is exactly the one your body recognizes."
  }
] as const

const promises = [
  "Clinically guided",
  "Responsibly sourced",
  "Tailored to you"
] as const

const Photo = <M>(h: Html.H<M>, src: string) =>
  h.div.class("about-media").children(
    h.img.attrs({ src, alt: "", loading: "lazy", decoding: "async" })
  )

export const AboutPage = Html.component({
  name: "AboutPage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("About")],
  view: (h) =>
    h.main.class("page about").children(
      h.section.class("about-hero").attr("data-header-tone", "light")
        .attr("aria-labelledby", "about-title").children(
          h.img.attrs({
            src: "/images/hero-spine-light.webp",
            alt: "",
            fetchpriority: "high"
          }).class("about-hero-image"),
          h.div.class("about-hero-copy").children(
            h.p.class("about-eyebrow mono").children("About EADÉN"),
            h.h1.attr("id", "about-title").class("about-hero-title").children(
              "Your body already knows how to heal."
            ),
            h.p.class("about-hero-lead").children(
              "It just needs the right signals, delivered pure."
            )
          )
        ),
      h.section.class("about-split").onMount(RevealOnView()).children(
        Photo(h, "/images/bubbles.webp"),
        h.div.class("about-copy").children(
          h.p.class("about-eyebrow mono").children("Why peptides"),
          h.h2.class("about-heading").children("Your body speaks in signals"),
          h.p(
            "Peptides are short chains of amino acids your body already makes. They act as messengers, guiding metabolism, repair, energy, sleep and skin."
          ),
          h.p(
            "Stress, inflammation and time make those signals quieter. Peptides restore them, working with your biology instead of against it."
          )
        )
      ),
      h.section.class("about-purity").attr("data-header-tone", "light")
        .attr("aria-labelledby", "about-purity-title")
        .onMount(RevealOnView()).children(
          h.p.class("about-eyebrow mono").children("Purity matters"),
          h.h2.attr("id", "about-purity-title").class("about-statement")
            .children("A peptide is only as good as its purity."),
          h.p.class("about-purity-lead").children(
            "A peptide is a precise sequence of amino acids. Change the sequence, or let anything else into the vial, and the signal changes with it. So we never take quality on faith."
          ),
          h.ol.class("about-proofs").children(
            proofs.map((proof) =>
              h.li.key(proof.number).class("about-proof").children(
                h.span.class("about-proof-number mono").children(proof.number),
                h.h3.class("about-proof-title").children(proof.title),
                h.p(proof.text)
              )
            )
          ),
          h.p.class("about-purity-note mono").children(
            "We review the Certificate of Analysis for every batch before it reaches you."
          )
        ),
      h.section.class("about-split about-split-reverse").onMount(RevealOnView())
        .children(
          Photo(h, "/images/vial-crown-cap-tilted.webp"),
          h.div.class("about-copy").children(
            h.p.class("about-eyebrow mono").children("Who makes it"),
            h.h2.class("about-heading").children(
              "Premier U.S. pharmacies, and only those"
            ),
            h.p(
              "We source exclusively from a select network of licensed U.S. compounding pharmacies, held to federal and state pharmacy standards and chosen for their credentials and rigorous quality practices."
            ),
            h.p(
              "Every step, from consultation to your door, is built to be safe, compliant and seamless."
            )
          )
        ),
      h.section.class("about-split about-split-dark").attr("data-header-tone", "light")
        .onMount(RevealOnView()).children(
          Photo(h, "/images/hand-over-face.webp"),
          h.div.class("about-copy").children(
            h.p.class("about-eyebrow mono").children("Guided care"),
            h.h2.class("about-heading").children("A licensed provider, every time"),
            h.p(
              "A licensed medical provider reviews your health history and goals before anything is prescribed, so your plan is built for you, not for everyone."
            ),
            h.ul.class("about-promises mono").children(
              promises.map((promise) => h.li.key(promise).children(promise))
            )
          )
        ),
      h.section.class("about-clear").onMount(RevealOnView()).children(
        h.p.class("about-eyebrow mono").children("Nothing hidden"),
        h.h2.class("about-statement").children(
          "You know what’s in it, where it’s made, and what you pay."
        ),
        h.p.class("about-clear-lead").children(
          "No trends, no quick fixes, no fine print. Manage or cancel your plan at any time."
        )
      ),
      h.section.class("about-close").attr("data-header-tone", "light")
        .onMount(RevealOnView()).children(
          h.img.attrs({
            src: "/images/leaf-on-skin.webp",
            alt: "",
            loading: "lazy",
            decoding: "async"
          }).class("about-close-image"),
          h.div.class("about-close-copy").children(
            h.h2.class("about-statement").children("A return to what works."),
            h.p.class("about-close-lead").children(
              "Modern science, working with the intelligence already in your body."
            ),
            h.div.class("about-actions").children(
              h.a.attr("href", shopUrl()).class("button about-button")
                .children("Explore products"),
              h.a.attr("href", askEadenUrl).class("about-link mono")
                .children("Ask EADÉN")
            )
          )
        )
    )
})
