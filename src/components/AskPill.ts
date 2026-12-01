import { Component, Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect } from "effect"
import { askUrl } from "../routes.ts"

// The minimised Ask EADÉN concierge: a black pill fixed at the top right,
// her portrait, "Ask me anything…", opening the conversation. On the home
// page it appears once the visitor has scrolled past the Ask EADÉN section;
// elsewhere it's there from the start. Its × hides it for the rest of the
// visit.

const dismissedKey = "eaden-ask-pill-dismissed"

const ShowAskPill = Mount.make("ShowAskPill", {}, (node: HTMLElement) =>
  Effect.callback<typeof Component.noop>(() => {
    const dismissed = () => {
      try {
        return window.sessionStorage.getItem(dismissedKey) === "1"
      } catch {
        return false
      }
    }
    let frame = 0
    const measure = () => {
      frame = 0
      const section = document.querySelector(".home-ask")
      const visible = !dismissed() &&
        (section === null || section.getBoundingClientRect().bottom < 0)
      node.toggleAttribute("data-visible", visible)
    }
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(measure)
    }
    const close = node.querySelector(".ask-pill-close")
    const onClose = () => {
      try {
        window.sessionStorage.setItem(dismissedKey, "1")
      } catch {
        // Private browsing: hidden for this page only.
      }
      node.removeAttribute("data-visible")
    }
    // Pages swap under #main without scrolling; re-check when they do.
    const main = document.getElementById("main")
    const pages = new MutationObserver(schedule)
    if (main !== null) pages.observe(main, { childList: true, subtree: true })
    close?.addEventListener("click", onClose)
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    measure()
    return Effect.sync(() => {
      window.cancelAnimationFrame(frame)
      pages.disconnect()
      close?.removeEventListener("click", onClose)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    })
  }))

export const AskPill = <M>(h: Html.H<M>) =>
  h.div.class("ask-pill").onMount(ShowAskPill()).children(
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
      .class("ask-pill-close").children(
        h.svg.attrs({
          viewBox: "0 0 16 16",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "1.3",
          "aria-hidden": "true"
        }).children(h.path.attr("d", "M4 4l8 8M12 4l-8 8"))
      )
  )
