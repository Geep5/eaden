import { Component, Head, Mount } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema } from "effect"
import { shopUrl } from "../../routes.ts"

// "Why Peptides?": a full-bleed hero, then six numbered pillars whose huge
// numerals overlap their imagery. Scrolling brings each numeral (and the
// last pillar) into focus and drifts the pictures; see TrackPillars.

interface Pillar {
  readonly number: string
  readonly title: string
  readonly lines: ReadonlyArray<string>
  readonly image: string | null
}

const pillars: ReadonlyArray<Pillar> = [
  {
    number: "01",
    title: "QUALITY",
    lines: ["Trusted U.S. pharmacies.", "Batch-tested peptides."],
    image: "/images/why-peptides-bw.webp"
  },
  {
    number: "02",
    title: "INTELLIGENCE",
    lines: ["Your AI concierge.", "On call 24/7."],
    image: "/images/eye-closeup.webp"
  },
  {
    number: "03",
    title: "EXPERTISE",
    lines: ["Real medical experts.", "Care tailored to you."],
    image: "/images/hands-golden-water.webp"
  },
  {
    number: "04",
    title: "EASE",
    lines: ["Fine needles.", "Clear guidance.", "Simple start."],
    image: "/images/why-peptides-bw.webp"
  },
  {
    number: "05",
    title: "DELIVERY",
    lines: ["Temperature-conscious", "shipping. Discreet arrival."],
    image: "/images/arms-embrace.webp"
  },
  {
    number: "06",
    title: "ESSENTIALS",
    lines: ["Your complete injection kit.", "Every essential included."],
    image: null
  }
]

// 1 while the element's middle sits in the central band of the viewport,
// easing to 0 as it nears either edge.
const focusOf = (rect: DOMRect, viewport: number) => {
  const distance = Math.abs(rect.top + rect.height / 2 - viewport / 2) /
    (viewport / 2)
  const t = Math.min(1, Math.max(0, (0.8 - distance) / 0.5))
  return t * t * (3 - 2 * t)
}

// Writes each pillar's scroll position into CSS variables on every frame the
// page scrolls: `--science-progress` (-1 above the viewport, 0 centred, 1
// below) drives the parallax, `--science-focus` (0..1) the numerals' fade.
// The list only gets `data-motion` here, so without JS, or when the visitor
// prefers reduced motion, every pillar stays fully lit and still.
const TrackPillars = Mount.make("TrackPillars", {}, (node: HTMLElement) =>
  Effect.callback<typeof Component.noop>(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const items = Array.from(
      node.querySelectorAll<HTMLElement>(":scope > .science-pillar")
    )
    let frame = 0

    const measure = () => {
      frame = 0
      const viewport = window.innerHeight
      for (const item of items) {
        const rect = item.getBoundingClientRect()
        const progress = Math.min(
          1,
          Math.max(
            -1,
            (rect.top + rect.height / 2 - viewport / 2) /
              (viewport / 2 + rect.height / 2)
          )
        )
        const numeral = item.querySelector(".science-pillar-number")
        const focus = numeral === null
          ? 1
          : focusOf(numeral.getBoundingClientRect(), viewport)
        item.style.setProperty("--science-progress", progress.toFixed(4))
        item.style.setProperty("--science-focus", focus.toFixed(3))
      }
    }

    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(measure)
    }

    const stop = () => {
      window.cancelAnimationFrame(frame)
      frame = 0
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      node.removeAttribute("data-motion")
      for (const item of items) {
        item.style.removeProperty("--science-progress")
        item.style.removeProperty("--science-focus")
      }
    }

    const start = () => {
      node.setAttribute("data-motion", "")
      measure()
      window.addEventListener("scroll", schedule, { passive: true })
      window.addEventListener("resize", schedule)
    }

    const changedMotion = () => (motion.matches ? stop() : start())

    if (!motion.matches) start()
    motion.addEventListener("change", changedMotion)

    return Effect.sync(() => {
      motion.removeEventListener("change", changedMotion)
      stop()
    })
  }))

const Hero = <M>(h: Html.H<M>) =>
  h.section.class("science-hero").attr("aria-labelledby", "science-title")
    .children(
      h.img.attrs({
        src: "/images/why-peptides-bw.webp",
        alt: "",
        width: "1350",
        height: "1800",
        fetchpriority: "high"
      }).class("science-hero-image"),
      h.div.class("science-hero-inner").children(
        h.h1.attr("id", "science-title").class("science-hero-title").children(
          "Why Peptides?"
        ),
        h.div.class("science-hero-intro").children(
          h.h2.class("science-hero-heading").children(
            "Your body speaks in signals"
          ),
          h.p.class("science-hero-text").children(
            "Peptides are precise messengers that work within your body’s existing communication systems, supporting the processes behind metabolism, repair, energy, sleep, skin, and more. Eadén brings their extraordinary potential into a highly selective, personalized approach to modern health."
          ),
          h.a.attr("href", shopUrl()).class("science-hero-link").children(
            "Explore products"
          )
        )
      )
    )

const PillarItem = <M>(h: Html.H<M>, pillar: Pillar) =>
  h.li.key(pillar.number).class(`science-pillar science-pillar-${pillar.number}`)
    .children(
      pillar.image !== null &&
        h.div.class("science-pillar-media").children(
          h.img.attrs({ src: pillar.image, alt: "", loading: "lazy" })
        ),
      h.span.attr("aria-hidden", "true").class("science-pillar-number")
        .children(pillar.number),
      h.div.class("science-pillar-copy").children(
        h.h2.class("science-pillar-title").children(pillar.title),
        h.p.class("science-pillar-text").children(
          pillar.lines.map((line) =>
            h.span.key(line).class("science-pillar-line").children(line)
          )
        )
      )
    )

export const SciencePage = Html.component({
  name: "SciencePage",
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: () => [Head.title("Science")],
  view: (h) =>
    h.main.class("page science").attr("data-header-tone", "light").children(
      Hero(h),
      h.ol.class("science-pillars").onMount(TrackPillars()).children(
        pillars.map((pillar) => PillarItem(h, pillar))
      )
    )
})
