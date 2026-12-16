import { Component, Mount, Subscription, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import { scienceUrl, shopUrl } from "../../routes.ts"

// The full-viewport hero: a dissolving slideshow under a dark veil, the
// promise centred one phrase at a time and two mono links bottom left. It is its own
// component so a slide change re-renders only the hero.

// One photograph per title phrase: each phrase arrives with its own image.
const slides = [
  "portrait-hands-on-head",
  "amber-bubbles",
  "leaf-on-skin",
  "man-hands-on-head-bw",
  "leaf-skeleton-crisp"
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

// Holds the page still while the title's first phrase comes up on arrival at
// the top, so the visitor sees it before scrolling on. Wheel, touch and
// scroll keys are swallowed for that long; nothing is held when the visitor
// arrives part way down or has asked for reduced motion (no animations).
const TITLE_HOLD_MS = 3600

const HoldScrollForTitle = Mount.make(
  "HoldScrollForTitle",
  {},
  (node: HTMLElement) =>
    Effect.callback<typeof Component.noop>(() => {
      if (window.scrollY > 0 || node.getAnimations({ subtree: true }).length === 0) {
        return Effect.void
      }
      const block = (event: Event) => {
        if (!(event instanceof KeyboardEvent) || scrollKeys[event.key]) {
          event.preventDefault()
        }
      }
      const options = { passive: false }
      const release = () => {
        window.clearTimeout(timer)
        window.removeEventListener("wheel", block)
        window.removeEventListener("touchmove", block)
        window.removeEventListener("keydown", block)
      }
      window.addEventListener("wheel", block, options)
      window.addEventListener("touchmove", block, options)
      window.addEventListener("keydown", block)
      const timer = window.setTimeout(release, TITLE_HOLD_MS)
      return Effect.sync(release)
    })
)

// The promise, one phrase at a time, large and centred, each with its slide:
// it comes up out of a blur, holds, and gives way to the next, on a loop
// (see .home-hero-title). Same length as `slides`.
const titlePhrases = [
  "The Power of Nature",
  "Revolutionizing",
  "Health",
  "Through Your Own Body's",
  "Intelligence"
] as const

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

const SLIDE_DURATION = "3000 millis"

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
    // The pale leaf takes dark type: title, links and the header over it.
    const pale = slides[model.slide] === "leaf-skeleton-crisp"
    return h.section.class("home-hero")
      .attr("data-header-tone", pale ? "dark" : "light")
      .attr("data-slide", slides[model.slide])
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
            titlePhrases.map((phrase, index) =>
              h.span.key(phrase).class(
                "home-hero-title-part",
                index === model.slide && "is-active",
                index === previous && moving && "is-previous"
              ).children(phrase, index < titlePhrases.length - 1 && " ")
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
