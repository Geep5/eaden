import { HowItWorks } from "#components/HowItWorks"
import { AskPortrait } from "#components/AskConcierge"
import { RevealOnView } from "#components/RevealOnView"
import { Component, Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect } from "effect"
import { askUrl, productUrl, shopUrl } from "../../routes.ts"

// The home page's static sections, top to bottom after the hero. The
// collections section has state and lives in HomePage.

// The header's About link is `/#about`. A full load scrolls there by
// itself; arriving from another page in the app mounts the section fresh,
// so it scrolls itself into view when the URL names it.
export const ScrollToHashTarget = Mount.make(
  "ScrollToHashTarget",
  {},
  (node: HTMLElement) =>
    Effect.sync(() => {
      if (node.id !== "" && window.location.hash === `#${node.id}`) {
        requestAnimationFrame(() => node.scrollIntoView())
      }
    }).pipe(Effect.as(Component.noop))
)

const ArrowIcon = <M>(h: Html.H<M>, d: string) =>
  h.svg.attrs({
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.4",
    "aria-hidden": "true"
  }).class("home-icon").children(h.path.attr("d", d))

const arrowRight = "M3 10h13M11 4.5 16.5 10 11 15.5"
const arrowUpRight = "M5.5 14.5 14.5 5.5M7 5.5h7.5V13"

// Pins a section (the track's only child) to the top of the window while the
// visitor scrolls through the track's extra length, and counts the thresholds
// of that scroll passed into `data-step`; the section's CSS decides what each
// step shows. Steps only go up: once shown, copy stays shown until the next
// page load. A section taller than the window shows the rest of itself once
// the hold ends. Only `data-motion` pins or hides anything, so without JS or
// with reduced motion it's a plain block.
//
// Once the whole track has scrolled above the window and scrolling has
// settled, the effect retires for the rest of the visit: the pin and its
// extra length go, so scrolling back up passes the section without a hold.
// The page is shortened above the window, so the scroll position moves up by
// the same amount in one instant step (not the page's smooth scrolling, and
// with the browser's own scroll anchoring off for that step so it isn't
// applied twice); what's on screen doesn't move.
const settleDelay = 200

const pinSteps = (stepAt: ReadonlyArray<number>) => (node: HTMLElement) =>
  Effect.callback<typeof Component.noop>(() => {
    const section = node.firstElementChild
    if (
      !(section instanceof HTMLElement) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return Effect.void
    }
    const root = document.documentElement
    let frame = 0
    let settle = 0
    let step = 0
    const stop = () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", schedule)
    }
    const retire = () => {
      if (node.getBoundingClientRect().bottom > 0) return
      stop()
      // Read before the page shortens: near the bottom of the page the
      // browser clamps the scroll position as soon as it does.
      const before = node.offsetHeight
      const scrolled = window.scrollY
      root.style.overflowAnchor = "none"
      node.removeAttribute("data-motion")
      node.removeAttribute("data-step")
      window.scrollTo({
        top: scrolled + node.offsetHeight - before,
        behavior: "instant"
      })
      window.requestAnimationFrame(() =>
        root.style.removeProperty("overflow-anchor")
      )
    }
    const measure = () => {
      frame = 0
      const rect = node.getBoundingClientRect()
      const progress = -rect.top / (rect.height - section.offsetHeight)
      const reached = stepAt.filter((at) => progress >= at).length
      if (reached > step) {
        step = reached
        node.setAttribute("data-step", String(step))
      }
    }
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(measure)
    }
    const onScroll = () => {
      schedule()
      window.clearTimeout(settle)
      settle = window.setTimeout(retire, settleDelay)
    }
    node.setAttribute("data-motion", "")
    node.setAttribute("data-step", "0")
    measure()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", schedule)
    settle = window.setTimeout(retire, settleDelay)
    return Effect.sync(stop)
  })

// Writes how far a section has scrolled into view to `--p` on it, from 0
// as its top enters at the bottom of the window to 1 once its top is near
// the top, and marks it `data-in` once it is past halfway. Its CSS drives
// the motion from those. With reduced motion neither is set, and the CSS
// shows everything in place.
const TrackScrollIn = Mount.make(
  "TrackScrollIn",
  {},
  (node: HTMLElement) =>
    Effect.callback<typeof Component.noop>(() => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return Effect.void
      }
      let frame = 0
      const measure = () => {
        frame = 0
        const height = window.innerHeight
        const progress = (height - node.getBoundingClientRect().top) /
          (height * 0.85)
        node.style.setProperty(
          "--p",
          Math.min(1, Math.max(0, progress)).toFixed(3)
        )
        // Text pours in once the section is well in view, and resets once
        // it has left below, so it plays again on the way back down.
        if (progress >= 0.55) node.setAttribute("data-in", "")
        else if (progress <= 0) node.removeAttribute("data-in")
      }
      const schedule = () => {
        if (frame === 0) frame = window.requestAnimationFrame(measure)
      }
      node.setAttribute("data-motion", "")
      measure()
      window.addEventListener("scroll", schedule, { passive: true })
      window.addEventListener("resize", schedule)
      return Effect.sync(() => {
        window.cancelAnimationFrame(frame)
        window.removeEventListener("scroll", schedule)
        window.removeEventListener("resize", schedule)
      })
    })
)

// GHK - CU: as the section scrolls up into place, step 1 brings the vial in
// and step 2 its copy right after; the section then holds briefly, fully
// shown, before the page scrolls on.
const RevealGhk = Mount.make("RevealGhk", {}, pinSteps([-0.8, -0.5]))

// Why Peptides arrives as the next shot of the hero's film: as it scrolls
// in, the photo sharpens and settles (tied to the scroll), and once it is
// well in view every line of text pours in letter by letter, a quick
// waterfall from the title through to the link, whose underline then draws
// itself (see .home-why).
const whyTitle = "Why Peptides?"
const whySubtitle = "Your body speaks in signals"
const whyBody =
  "Peptides are precise messengers that work within your body’s existing communication systems, supporting the processes behind metabolism, repair, energy, sleep, skin, and more. Eadén brings their extraordinary potential into a highly selective, personalized approach to modern health."
const whyLink = "Explore products"

// Each line's letters, as words that never break inside, each letter with
// its entrance delay `--d` (ms): the line starts at `start` and moves on by
// `step` per letter. Read aloud from the parent's aria-label.
const Waterfall = <M>(h: Html.H<M>, text: string, start: number, step: number) => {
  let index = 0
  const words = text.split(" ")
  return words.flatMap((word, w) => {
    const letters = [...word].map((letter) =>
      h.span.key(String(index)).class("home-why-letter")
        .style({ "--d": `${start + step * index++}ms` })
        .children(letter)
    )
    index++
    const span = h.span.key(String(w)).attr("aria-hidden", "true")
      .class("home-why-word").children(letters)
    return w < words.length - 1 ? [span, " "] : [span]
  })
}

// When each line starts and how fast it runs: quick for the long paragraph,
// so the whole section has arrived in about two seconds.
const bodyStart = 650
const linkStart = bodyStart + whyBody.length * 4 + 150

export const WhyPeptides = <M>(h: Html.H<M>) =>
  h.section.class("home-why").attr("data-header-tone", "light")
    .attr("aria-labelledby", "home-why-title")
    .onMount(TrackScrollIn())
    .children(
      h.img.attrs({
        src: "/images/woman-neck-up.webp",
        alt: "",
        loading: "lazy",
        decoding: "async"
      }).class("home-why-image"),
      h.div.class("home-why-content").children(
        h.h2.attrs({ id: "home-why-title", "aria-label": whyTitle })
          .class("home-why-title").children(Waterfall(h, whyTitle, 0, 35)),
        h.div.class("home-why-copy").children(
          h.h3.attr("aria-label", whySubtitle).class("home-why-subtitle")
            .children(Waterfall(h, whySubtitle, 320, 12)),
          h.p.attr("aria-label", whyBody).class("home-why-body")
            .children(Waterfall(h, whyBody, bodyStart, 4)),
          h.a.attrs({ href: shopUrl(), "aria-label": whyLink })
            .class("home-why-link")
            .style({ "--d": `${linkStart + whyLink.length * 15}ms` })
            .children(Waterfall(h, whyLink, linkStart, 15))
        )
      )
    )

export const GhkFeature = <M>(h: Html.H<M>) =>
  h.div.class("home-ghk-track").onMount(RevealGhk()).children(
    h.section.class("home-ghk").attr("aria-labelledby", "home-ghk-title")
      .children(
        h.a.attrs({
          href: productUrl("ghk-cu"),
          tabindex: "-1",
          "aria-hidden": "true"
        }).class("home-ghk-media").children(
          // Desktop gets a copy with the floor shadow 80px (on screen) closer to the bottle.
          h.picture.children(
            h.source.attrs({ media: "(min-width: 961px)", srcset: "/images/vial-tilted-shadow-up.webp" }),
            h.img.attrs({
              src: "/images/vial-tilted.webp",
              alt: "",
              loading: "lazy",
              decoding: "async"
            })
          )
        ),
        h.h2.attr("id", "home-ghk-title").class("home-ghk-title mono").children(
          h.a.attrs({ href: productUrl("ghk-cu"), "aria-label": "GHK-CU" })
            .children("GHK - CU")
        ),
        h.p.class("home-ghk-lead").children(
          "A regenerative peptide designed to support how your skin rebuilds and restores."
        ),
        h.div.class("home-ghk-notes mono").children(
          h.p("Gold standard", h.br, "of skincare"),
          h.p("Your reset for skin repair, collagen, and quiet regeneration.")
        )
      )
  )

// Each tile opens the shop on its collection (handles from `collections`).
const focusAreas = [
  {
    title: ["Weight &", "Metabolism"],
    collection: "weight-loss-metabolism",
    description:
      "Quiet cravings, support metabolic health, and help your body use energy more effectively.",
    image: "/images/portrait-freckles.webp",
    position: "right center"
  },
  {
    title: ["Repair & Renewal"],
    collection: "recovery-repair",
    description:
      "Support your body’s natural ability to repair, recover, regulate inflammation, and rebuild from within.",
    image: "/images/torso-side.webp",
    position: "center"
  },
  {
    title: ["Longevity", "& Vitality"],
    collection: "longevity-immunity",
    description:
      "Optimize energy, sleep, strength, resilience, and the foundational systems that shape how you feel and age.",
    image: "/images/why-peptides-bw.webp",
    position: "center"
  }
] as const

export const FocusAreas = <M>(h: Html.H<M>) =>
  h.section.class("home-focus").attr("data-header-tone", "light")
    .attr("aria-label", "Shop by goal").children(
    h.p.class("home-focus-intro").children(
      "Peptides are intelligent messengers that work with the body’s natural signaling systems—supporting everything from metabolism and repair to energy, sleep, skin & healthy aging. Explore targeted options based on what you want to improve and how you want to feel."
    ),
    h.ul.class("home-focus-tiles").children(
      focusAreas.map((area) =>
        h.li.key(area.collection).children(
          h.a.attr("href", shopUrl(area.collection)).class("home-focus-tile")
            .children(
              h.img.attrs({
                src: area.image,
                alt: "",
                loading: "lazy",
                decoding: "async"
              }).style({ objectPosition: area.position }),
              h.div.class("home-focus-text").children(
                h.h3.class("home-focus-title").children(
                  area.title.map((line, index) =>
                    h.span.key(String(index)).children(
                      index === 0 ? line : ` ${line}`
                    )
                  )
                ),
                h.div.class("home-focus-reveal").children(
                  h.p.class("home-focus-description mono").children(
                    area.description
                  )
                )
              ),
              h.span.class("home-focus-cta").attr("aria-hidden", "true")
                .children("Quick view")
            )
        )
      )
    )
  )

const prompts = [
  "Which peptides match my goals?",
  "Compare BPC-157 and KLow",
  "What should I know about tirzepatide?",
  "Help me prepare for my consultation"
] as const

// `standalone`: the opening of the Ask EADÉN page, with its title as the
// page's heading and a larger button into the chat.
export const AskEaden = <M>(h: Html.H<M>, standalone = false) =>
  h.section.class("home-ask", standalone && "home-ask-standalone").attr("aria-labelledby", "home-ask-title")
    .children(
      h.div.class("home-ask-inner").children(
        h.div.class("home-ask-copy").children(
          h.p.class("home-ask-eyebrow eyebrow").children(
            h.span.class("status-dot").attr("aria-hidden", "true"),
            "AI-powered peptide guidance"
          ),
          h.p.class("home-ask-lead").children(
            "Personalized guidance, grounded in your goals."
          ),
          (standalone ? h.h1 : h.h2).attr("id", "home-ask-title")
            .class("home-ask-title").children(
              "Where would you",
              h.br,
              "like to begin?"
            ),
          h.p.class("home-ask-body").children(
            "Choose a prompt or ask in your own words. I'll help you explore your options and prepare for an informed conversation with your provider."
          ),
          h.a.attr("href", askUrl()).class(
            "home-ask-cta",
            standalone && "home-ask-cta-large"
          ).children(
            standalone ? "Ask EADÉN" : "Ask Eadén anything",
            ArrowIcon(h, arrowRight)
          )
        ),
        h.div.class("home-ask-panel").onMount(RevealOnView()).children(
          AskPortrait(h, "home-ask-portrait"),
          h.ul.class("home-ask-prompts").attr("aria-label", "Suggested prompts")
            .children(
              prompts.map((prompt, index) =>
                h.li.key(prompt).style({ "--i": String(index) }).children(
                  h.a.attr("href", askUrl(prompt)).class("home-ask-prompt")
                    .children(
                      h.span.class("home-ask-prompt-text").children(prompt),
                      ArrowIcon(h, arrowUpRight)
                    )
                )
              )
            )
        )
      )
    )

export const Sourcing = <M>(h: Html.H<M>) =>
  h.section.attrs({ id: "about", "aria-label": "About EADÉN" })
    .class("home-about")
    .onMount(ScrollToHashTarget())
    .children(
      h.p.class("home-about-statement").children(
        [
          "EADÉN Wellness sets an uncompromising standard for peptide care.",
          "We source exclusively from a select network of premier U.S. compounding pharmacies, chosen for their expertise, credentials & rigorous quality practices.",
          "Every Certificate of Analysis is reviewed to verify purity, potency & identity."
        ].map((sentence, index) =>
          h.span.key(String(index)).children(sentence, index < 2 && " ")
        )
      )
    )

export const HowItWorksSection = <M>(h: Html.H<M>) =>
  h.section.class("home-how").attr("aria-labelledby", "home-how-title")
    .children(
      h.h2.attr("id", "home-how-title").class("home-how-title").children(
        "How it Works"
      ),
      // Placeholder from the design: four markers with the first lit, one
      // per step below.
      h.ol.class("home-how-markers mono").attr("aria-hidden", "true")
        .children(
          ["01", "02", "03", "04"].map((marker, index) =>
            h.li.key(marker).class(index === 0 && "is-current").children(
              marker
            )
          )
        ),
      HowItWorks(h)
    )
