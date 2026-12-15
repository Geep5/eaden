import { AskUnavailable, ChatMessage, popularPrompts } from "#domain/Ask"
import {
  Command,
  Component,
  Head,
  Mount,
  Subscription,
  UiSchema
} from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Effect, Schema, Stream } from "effect"
import { askUrl } from "../../routes.ts"
import { Concierge } from "../../services/Concierge.ts"
import { holdToTalk, speakReply, voiceSupported } from "./voice.ts"

// Ask EADÉN: a full-screen conversation with the concierge. The greeting and
// the starting points are part of the page; the Model holds only what the
// visitor asked and what the concierge answered.

// Kimbele's opening, verbatim from her notes to Harry.
const greeting =
  "Hi, I’m EADÉN—your wellness concierge & peptide guide. I’m here to make peptides feel a whole lot less complicated. Tell me what you’re hoping to work on—from weight & metabolism to energy, recovery, skin, sleep or longevity—and I’ll help you understand what may be worth exploring and why. What are you hoping to optimize?"

const notConfiguredNotice =
  "Ask EADÉN isn't connected yet. Please check back soon."

const AskStatus = Schema.Literals([
  "Idle",
  "Thinking",
  "NotConfigured",
  "Failed"
])

const AskPageModel = Schema.Struct({
  messages: Schema.Array(ChatMessage),
  // Set by the server's first reply; later messages join that transcript.
  conversationId: Schema.NullOr(Schema.String),
  draft: Schema.String,
  status: AskStatus,
  // The `?q=` prompt is sent once, in the browser.
  sentInitialPrompt: Schema.Boolean
})
type AskPageModel = typeof AskPageModel.Type

export const AskPageMessage = UiSchema.TaggedEnum({
  UpdatedDraft: { value: Schema.String },
  SubmittedQuestion: {},
  ClickedPrompt: { prompt: Schema.String },
  OpenedWithPrompt: { prompt: Schema.String },
  ClickedRetry: {},
  SucceededAskConcierge: { reply: Schema.String, conversationId: Schema.String },
  FailedAskConcierge: { reason: AskUnavailable.fields.reason }
})
export type AskPageMessage = typeof AskPageMessage.Type

export class AskConcierge extends Command.Service<AskConcierge>()(
  "ask/AskConcierge",
  {
    args: {
      conversationId: Schema.NullOr(Schema.String),
      messages: Schema.Array(ChatMessage)
    },
    success: AskPageMessage
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const concierge = yield* Concierge
      return (request) =>
        concierge.ask(request).pipe(
          Effect.match({
            onSuccess: (reply) => AskPageMessage.SucceededAskConcierge(reply),
            onFailure: (error) =>
              AskPageMessage.FailedAskConcierge({ reason: error.reason })
          })
        )
    })
  )
}

const ConversationEnd = Html.ref("AskPage.conversationEnd", "div")

const showNewest = HtmlCommand.scrollIntoView(
  ConversationEnd,
  (found) => found,
  { block: "end" }
).pipe(Command.asNoop)

// Keeps the input bar above an on-screen keyboard: the visual viewport
// shrinks while the layout viewport, which `position: fixed` follows, doesn't.
const KeepAboveKeyboard = Mount.make(
  "KeepAboveKeyboard",
  {},
  (node: HTMLElement) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const viewport = window.visualViewport
        if (viewport === null) return () => {}
        const place = () => {
          const covered = window.innerHeight - viewport.height -
            viewport.offsetTop
          node.style.setProperty(
            "--ask-keyboard",
            `${Math.max(0, Math.round(covered))}px`
          )
        }
        place()
        viewport.addEventListener("resize", place)
        viewport.addEventListener("scroll", place)
        return () => {
          viewport.removeEventListener("resize", place)
          viewport.removeEventListener("scroll", place)
        }
      }),
      (stop) => Effect.sync(stop)
    ).pipe(Effect.andThen(Effect.never), Effect.as(Component.noop))
)

// The microphone button: hold to talk, release to send (./voice.ts). It
// stays hidden where the browser can't record, and before the page hydrates.
const VoiceButton = Mount.make(
  "VoiceButton",
  {},
  (node: HTMLElement) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        if (!voiceSupported()) return () => {}
        node.hidden = false
        return holdToTalk(node)
      }),
      (stop) => Effect.sync(stop)
    ).pipe(Effect.andThen(Effect.never), Effect.as(Component.noop))
)

// Every reply is also spoken aloud.
const SpeakReply = Command.make(
  "ask/SpeakReply",
  { args: { conversationId: Schema.String } },
  ({ conversationId }) =>
    Effect.sync(() => speakReply(conversationId)).pipe(Effect.as(Component.noop))
)

// The greeting, every reply and the notices share one bubble.
const AssistantBubble = (
  h: Html.H<AskPageMessage>,
  key: string,
  text: string
) =>
  h.li.key(key).class("ask-message ask-message-assistant").children(
    h.p.class("ask-message-label").children("Ask EADÉN"),
    h.p.class("ask-message-text").children(text)
  )

const Status = (h: Html.H<AskPageMessage>, model: AskPageModel) => {
  switch (model.status) {
    case "Idle":
      return null
    case "Thinking":
      return h.li.key("status").class("ask-thinking").children("Thinking…")
    case "NotConfigured":
      return AssistantBubble(h, "status", notConfiguredNotice)
    case "Failed":
      return AssistantBubble(h, "status", "Ask EADÉN couldn't answer just now.")
        .children(
          h.button.attr("type", "button").class("ask-retry")
            .on("click", AskPageMessage.ClickedRetry())
            .children("Try again")
        )
  }
}

const iconAttrs = {
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "1.6",
  "aria-hidden": "true"
} as const

const AskPageNoDeps = Html.component({
  name: "AskPage",
  // `closeHref`: the page the visitor came from.
  props: Schema.Struct({
    initialPrompt: Schema.NullOr(Schema.String),
    closeHref: Schema.String
  }),
  model: AskPageModel,
  message: AskPageMessage,
  // A reply in flight isn't running after Back, so offer to ask again.
  restore: (model) =>
    model.status === "Thinking" ? { ...model, status: "Failed" as const } : model
}).make({
  init: () => ({
    messages: [],
    conversationId: null,
    draft: "",
    status: "Idle",
    sentInitialPrompt: false
  }),
  update: ($, message) => {
    const canAsk = (text: string) =>
      text.trim() !== "" && $.model.status !== "Thinking"
    const ask = (text: string) => {
      const messages = [
        ...$.model.messages,
        { role: "user" as const, content: text.trim() }
      ]
      return $.evolve({ messages, status: "Thinking" })
        .run(AskConcierge.make({ conversationId: $.model.conversationId, messages }))
        .run(showNewest)
    }
    return AskPageMessage.match(message, {
      UpdatedDraft: ({ value }) => $.evolve({ draft: value }),
      SubmittedQuestion: () =>
        canAsk($.model.draft)
          ? ask($.model.draft).evolve({ draft: "" })
          : $.model,
      ClickedPrompt: ({ prompt }) => canAsk(prompt) ? ask(prompt) : $.model,
      OpenedWithPrompt: ({ prompt }) =>
        $.model.sentInitialPrompt
          ? $.model
          : canAsk(prompt)
          ? ask(prompt).evolve({ sentInitialPrompt: true })
          : $.evolve({ sentInitialPrompt: true }),
      ClickedRetry: () =>
        $.model.status !== "Failed"
          ? $.model
          : $.evolve({ status: "Thinking" })
            .run(AskConcierge.make({
              conversationId: $.model.conversationId,
              messages: $.model.messages
            }))
            .run(showNewest),
      SucceededAskConcierge: ({ reply, conversationId }) =>
        $.evolve({
          messages: (messages) => [
            ...messages,
            { role: "assistant" as const, content: reply }
          ],
          conversationId,
          status: "Idle"
        }).run(showNewest).run(SpeakReply.make({ conversationId })),
      FailedAskConcierge: ({ reason }) =>
        $.evolve({ status: reason }).run(showNewest)
    })
  },
  subscriptions: ({ model, props }) => [
    props.initialPrompt !== null && !model.sentInitialPrompt &&
    Subscription.make(
      "initialPrompt",
      props.initialPrompt,
      (prompt) => Stream.make(AskPageMessage.OpenedWithPrompt({ prompt }))
    )
  ],
  head: () => [Head.title("Ask EADÉN")],
  view: (h, model) =>
    h.main.class("ask-page").children(
      h.a.attrs({ href: h.props.closeHref, "aria-label": "Close Ask EADÉN" })
        .class("ask-close")
        .children(
          h.svg.attrs(iconAttrs).children(
            h.path.attr("d", "M4.5 4.5l11 11M15.5 4.5l-11 11")
          )
        ),
      h.header.class("ask-intro").children(
        h.img.attrs({
          src: "/images/portrait-wet-hair.webp",
          alt: "",
          width: "64",
          height: "64"
        }).class("ask-avatar"),
        h.p.class("ask-eyebrow").children(
          h.span.class("ask-dot").attr("aria-hidden", "true"),
          "AI-powered guidance"
        ),
        h.h1.class("ask-title").children("Ask EADÉN")
      ),
      h.section.class("ask-conversation").attr("aria-label", "Conversation")
        .children(
          h.ol.class("ask-messages").attrs({
            role: "log",
            "aria-live": "polite"
          }).children(
            AssistantBubble(h, "greeting", greeting),
            model.messages.map((message, index) =>
              message.role === "assistant"
                ? AssistantBubble(h, String(index), message.content)
                : h.li.key(String(index)).class("ask-message ask-message-user")
                  .children(
                    h.p.class("sr-only").children("You"),
                    h.p.class("ask-message-text").children(message.content)
                  )
            ),
            Status(h, model)
          ),
          model.messages.length === 0 &&
            h.div.class("ask-prompts").children(
              h.p.class("ask-prompts-label").attr("id", "ask-prompts-label")
                .children("Popular starting points"),
              h.ul.class("ask-prompt-list").attr(
                "aria-labelledby",
                "ask-prompts-label"
              ).children(
                popularPrompts.map((prompt) =>
                  h.li.key(prompt).children(
                    h.button.attr("type", "button").class("ask-prompt")
                      .on("click", AskPageMessage.ClickedPrompt({ prompt }))
                      .children(prompt)
                  )
                )
              )
            ),
          h.div.class("ask-end").ref(ConversationEnd)
        ),
      h.div.class("ask-dock").onMount(KeepAboveKeyboard()).children(
        // Before hydration the form still works: it reloads with `?q=`.
        h.form.attrs({
          action: askUrl(),
          method: "get",
          "aria-label": "Ask EADÉN"
        }).class("ask-form")
          .on("submit", AskPageMessage.SubmittedQuestion())
          .children(
            h.input.attrs({
              type: "text",
              name: "q",
              placeholder: "Ask about a goal, peptide, or protocol...",
              "aria-label": "Your question",
              autocomplete: "off",
              enterkeyhint: "send"
            })
              .class("ask-input")
              .value(model.draft)
              .on("input", ({ value }) => AskPageMessage.UpdatedDraft({ value })),
            h.button.attrs({ type: "button", "aria-label": "Hold to talk to Ask EADÉN", hidden: "" })
              .class("ask-mic")
              .onMount(VoiceButton())
              .children(
                h.svg.attrs(iconAttrs).children(
                  h.path.attr("d", "M10 2.75a2.5 2.5 0 0 0-2.5 2.5v4.5a2.5 2.5 0 0 0 5 0v-4.5a2.5 2.5 0 0 0-2.5-2.5ZM4.75 9.5a5.25 5.25 0 0 0 10.5 0M10 14.75v2.5")
                )
              ),
            h.button.attrs({ type: "submit", "aria-label": "Send" })
              .class("ask-send")
              .prop("disabled", model.status === "Thinking")
              .children(
                h.svg.attrs(iconAttrs).children(
                  h.path.attr("d", "M10 16.5V3.5M4.5 9 10 3.5 15.5 9")
                )
              )
          ),
        h.p.class("ask-disclaimer").children(
          "Educational guidance only—not medical advice. Your licensed provider makes all treatment decisions. Chats are kept for 90 days and may be read by our team, so please don’t share personal details."
        )
      )
    )
})

export const AskPage = AskPageNoDeps.pipe(
  Component.provide([AskConcierge.layer])
)
