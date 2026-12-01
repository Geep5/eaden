import { Component, Mount } from "@effect/ui"
import { Effect } from "effect"

// Plays an element's entrance once it is well into view (clear of the bottom
// fifth of the window), by setting `data-revealed`; the element's CSS
// choreographs what comes in when (the home Ask EADÉN panel, the footer
// wordmark and line). It plays once per page load. Only `data-motion` hides
// anything, so without JS, or when the visitor prefers reduced motion, the
// element is simply there.
export const RevealOnView = Mount.make(
  "RevealOnView",
  {},
  (node: HTMLElement) =>
    Effect.callback<typeof Component.noop>(() => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return Effect.void
      }
      node.setAttribute("data-motion", "")
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          node.setAttribute("data-revealed", "")
          observer.disconnect()
        }
      }, { threshold: 0.35, rootMargin: "0px 0px -20% 0px" })
      observer.observe(node)
      return Effect.sync(() => observer.disconnect())
    })
)
