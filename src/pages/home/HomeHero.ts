import { Component, Mount, Subscription, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import { scienceUrl, shopUrl } from "../../routes.ts"

// The full-viewport hero: a dissolving slideshow under a dark veil, the
// two-line promise centred and two mono links bottom left. It is its own
// component so a slide change re-renders only the hero.

const slides = [
  "hero-spine-light",
  "vial-tilted",
  "flowers",
  "man-hands-on-head-bw",
  "portrait-hands-on-head",
  "bubbles"
] as const

// Reports whether the visitor asked for reduced motion, now and on change.
export const WatchMotionPreference = Mount.makeStream(
  "WatchMotionPreference",
  {},
  (_node: HTMLElement) =>
    Stream.callback<boolean>(Effect.fnUntraced(function*(queue) {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)")
      const onChange = (event: MediaQueryListEvent) =>
        Queue.offerUnsafe(queue, event.matches)
      Queue.offerUnsafe(queue, query.matches)
      yield* Effect.acquireRelease(
        Effect.sync(() => query.addEventListener("change", onChange)),
        () => Effect.sync(() => query.removeEventListener("change", onChange))
      )
    }))
)

const scrollKeys: Readonly<Record<string, true>> = {
  ArrowDown: true,
  ArrowUp: true,
  PageDown: true,
  PageUp: true,
  Home: true,
  End: true,
  " ": true
}

// Holds the page still while the title fades in on arrival at the top, so the
// visitor sees it whole before scrolling on. Wheel, touch and scroll keys are
// swallowed until the title's entrance animation ends; nothing is held when
// the visitor arrives part way down or the animation has already finished.
const HoldScrollForTitle = Mount.make(
  "HoldScrollForTitle",
  {},
  (node: HTMLElement) =>
    Effect.callback<typeof Component.noop>(() => {
      const entrance = node.getAnimations()
      if (window.scrollY > 0 || entrance.length === 0) return Effect.void
      const block = (event: Event) => {
        if (!(event instanceof KeyboardEvent) || scrollKeys[event.key]) {
          event.preventDefault()
        }
      }
      const options = { passive: false }
      const release = () => {
        window.removeEventListener("wheel", block)
        window.removeEventListener("touchmove", block)
        window.removeEventListener("keydown", block)
      }
      window.addEventListener("wheel", block, options)
      window.addEventListener("touchmove", block, options)
      window.addEventListener("keydown", block)
      Promise.all(entrance.map((animation) => animation.finished)).then(
        release,
        release
      )
      return Effect.sync(release)
    })
)

export const HomeHeroModel = Schema.Struct({
  slide: Schema.Number,
  // Unknown until the browser reports the visitor's preference; the
  // slideshow only runs once motion is known to be welcome.
  motion: Schema.Literals(["Unknown", "Allowed", "Reduced"])
})
export type HomeHeroModel = typeof HomeHeroModel.Type

export const HomeHeroMessage = UiSchema.TaggedEnum({
  TickedSlideshow: {},
  ChangedMotionPreference: { reduced: Schema.Boolean }
})

const SLIDE_DURATION = "4 seconds"

export const HomeHero = Html.component({
  name: "HomeHero",
  model: HomeHeroModel,
  message: HomeHeroMessage,
  // The preference comes from the DOM; the mount reports it again.
  restore: (model) => ({ ...model, motion: "Unknown" as const })
}).make({
  init: () => ({ slide: 0, motion: "Unknown" }),
  update: {
    TickedSlideshow: ($) =>
      $.evolve({ slide: (slide) => (slide + 1) % slides.length }),
    ChangedMotionPreference: ($, { reduced }) =>
      $.evolve({ motion: reduced ? "Reduced" : "Allowed" })
  },
  // Keyed on the slide, so each slide gets its full time on screen.
  subscriptions: ({ model }) => [
    model.motion === "Allowed" &&
    Subscription.make(
      "slideshow",
      model.slide,
      () =>
        Stream.fromEffect(
          Effect.as(Effect.sleep(SLIDE_DURATION), HomeHeroMessage.TickedSlideshow())
        )
    )
  ],
  view: (h, model) => {
    const previous = (model.slide + slides.length - 1) % slides.length
    const next = (model.slide + 1) % slides.length
    // The slide on screen fades in over the one before it; the next one is
    // already in the document so its image has loaded by its turn. Neither
    // is needed until motion is known to be welcome.
    const moving = model.motion === "Allowed"
    const shown = moving
      ? [...new Set([previous, model.slide, next])].sort((a, b) => a - b)
      : [model.slide]
    return h.section.class("home-hero").attr("data-header-tone", "light")
      .attr("aria-labelledby", "home-hero-title")
      .onMount(
        WatchMotionPreference().pipe(
          Mount.map((reduced) =>
            HomeHeroMessage.ChangedMotionPreference({ reduced })
          )
        )
      )
      .children(
        h.div.class("home-hero-slides").attr("aria-hidden", "true").children(
          shown.map((index) =>
            h.img.key(slides[index]).attrs({
              src: `/images/${slides[index]}.webp`,
              alt: "",
              decoding: "async",
              fetchpriority: index === 0 ? "high" : "auto"
            }).class(
              "home-hero-slide",
              index === model.slide && "is-active",
              index === previous && model.motion === "Allowed" &&
                "is-previous"
            )
          )
        ),
        h.div.class("home-hero-veil").attr("aria-hidden", "true"),
        h.h1.attr("id", "home-hero-title").class("home-hero-title")
          .onMount(HoldScrollForTitle()).children(
            // Two lines wide, three on phones (see .home-hero-title-part).
            h.span.class("home-hero-title-part").children(
              "The Future of Health"
            ),
            " ",
            h.span.class("home-hero-title-part").children(
              "Working with Nature"
            ),
            h.br,
            h.span.class("home-hero-title-part").children(
              "& Your Own Body's Intelligence."
            )
          ),
        h.nav.class("home-hero-links").attr("aria-label", "Get started")
          .children(
            h.a.attr("href", shopUrl()).class("home-hero-link mono").children(
              "Shop all"
            ),
            h.a.attr("href", scienceUrl).class("home-hero-link mono").children(
              "Discover our approach"
            )
          )
      )
  }
})
