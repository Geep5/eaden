import { Component, Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect } from "effect"
import { askUrl } from "../routes.ts"

// The floating Ask EADÉN concierge. It appears once the visitor has scrolled
// past the home page's Ask EADÉN section without starting a conversation
// (on other pages, from the start) as a card: her portrait, three prompts and
// an "Ask me anything…" bar. The card's × shrinks it to a small black pill at
// the top right; the pill's × hides it for the rest of the visit. Each step
// is remembered for the visit (`data-state`: card, pill or gone).

const stateKey = "eaden-ask-concierge"
type State = "card" | "pill" | "gone"

const prompts = [
  "Which peptides match my goals?",
  "What should I know about tirzepatide?",
  "Help me prepare for my consultation"
] as const

const readState = (): State => {
  try {
    const value = window.sessionStorage.getItem(stateKey)
    return value === "pill" || value === "gone" ? value : "card"
  } catch {
    return "card"
  }
}

const FloatAskConcierge = Mount.make(
  "FloatAskConcierge",
  {},
  (node: HTMLElement) =>
    Effect.callback<typeof Component.noop>(() => {
      let state = readState()
      let frame = 0
      const save = (next: State) => {
        state = next
        try {
          window.sessionStorage.setItem(stateKey, next)
        } catch {
          // Private browsing: remembered for this page only.
        }
        measure()
      }
      const measure = () => {
        frame = 0
        const section = document.querySelector(".home-ask")
        // The Ask EADÉN landing page is all about her: no floating copy.
        const passed = document.querySelector(".ask-landing") === null &&
          (section === null || section.getBoundingClientRect().bottom < 0)
        node.setAttribute(
          "data-state",
          passed && state !== "gone" ? state : "hidden"
        )
      }
      const schedule = () => {
        if (frame === 0) frame = window.requestAnimationFrame(measure)
      }
      const shrink = () => save("pill")
      const dismiss = () => save("gone")
      const cardClose = node.querySelector(".ask-card-close")
      const pillClose = node.querySelector(".ask-pill-close")
      // Pages swap under #main without scrolling; re-check when they do.
      const main = document.getElementById("main")
      const pages = new MutationObserver(schedule)
      if (main !== null) pages.observe(main, { childList: true, subtree: true })
      cardClose?.addEventListener("click", shrink)
      pillClose?.addEventListener("click", dismiss)
      window.addEventListener("scroll", schedule, { passive: true })
      window.addEventListener("resize", schedule)
      measure()
      return Effect.sync(() => {
        window.cancelAnimationFrame(frame)
        pages.disconnect()
        cardClose?.removeEventListener("click", shrink)
        pillClose?.removeEventListener("click", dismiss)
        window.removeEventListener("scroll", schedule)
        window.removeEventListener("resize", schedule)
      })
    })
)

const CloseIcon = <M>(h: Html.H<M>) =>
  h.svg.attrs({
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.3",
    "aria-hidden": "true"
  }).children(h.path.attr("d", "M4 4l8 8M12 4l-8 8"))

const arrowUpRight = "M5.5 14.5 14.5 5.5M7 5.5h7.5V13"

// Her portrait in motion: a silent loop of her opening her eyes and turning
// her head (from the design's prototype, played forward then back so it
// loops without a jump), over a still of its first frame. Callers style it
// through `className`.
export const AskPortrait = <M>(h: Html.H<M>, className: string) =>
  h.video.attrs({
    src: "/images/ask-portrait-loop.mp4",
    poster: "/images/ask-portrait-poster.webp",
    autoplay: "",
    muted: "",
    loop: "",
    playsinline: "",
    preload: "metadata",
    "aria-hidden": "true"
  }).prop("muted", true).class(className)

export const AskConcierge = <M>(h: Html.H<M>) =>
  h.div.class("ask-concierge").attr("data-state", "hidden")
    .onMount(FloatAskConcierge()).children(
      h.div.class("ask-card").children(
        h.div.class("ask-card-portrait-wrap").children(
          AskPortrait(h, "ask-card-portrait"),
          h.button.attrs({
            type: "button",
            "aria-label": "Minimise Ask EADÉN"
          }).class("ask-card-close").children(CloseIcon(h))
        ),
        h.ul.class("ask-card-prompts").attr("aria-label", "Suggested prompts")
          .children(
            prompts.map((prompt) =>
              h.li.key(prompt).children(
                h.a.attr("href", askUrl(prompt)).class("ask-card-prompt")
                  .children(
                    prompt,
                    h.svg.attrs({
                      viewBox: "0 0 20 20",
                      fill: "none",
                      stroke: "currentColor",
                      "stroke-width": "1.5",
                      "aria-hidden": "true"
                    }).children(h.path.attr("d", arrowUpRight))
                  )
              )
            )
          ),
        h.a.attr("href", askUrl()).class("ask-card-ask").children(
          h.svg.attrs({
            viewBox: "0 0 20 20",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "1.6",
            "aria-hidden": "true"
          }).children(h.path.attr("d", "M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12Zm4.5-1.5L17 17")),
          "Ask me anything…"
        )
      ),
      h.div.class("ask-pill").children(
        h.a.attr("href", askUrl()).class("ask-pill-link").children(
          h.img.attrs({
            src: "/images/portrait-wet-hair.webp",
            alt: "",
            loading: "lazy",
            decoding: "async"
          }).class("ask-pill-portrait"),
          h.span.class("ask-pill-text").children(
            h.span.class("ask-pill-eyebrow").children(
              "Ask EADÉN | Personalized guidance"
            ),
            h.span.class("ask-pill-prompt").children("Ask me anything…")
          )
        ),
        h.button.attrs({ type: "button", "aria-label": "Close Ask EADÉN" })
          .class("ask-pill-close").children(CloseIcon(h))
      )
    )
