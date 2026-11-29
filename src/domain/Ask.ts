import { Schema } from "effect"

export const ChatRole = Schema.Literals(["user", "assistant"])
export type ChatRole = typeof ChatRole.Type

export const ChatMessage = Schema.Struct({
  role: ChatRole,
  content: Schema.String
})
export type ChatMessage = typeof ChatMessage.Type

export const AskRequest = Schema.Struct({
  messages: Schema.Array(ChatMessage)
})
export type AskRequest = typeof AskRequest.Type

export const AskReply = Schema.Struct({ reply: Schema.String })
export type AskReply = typeof AskReply.Type

// `NotConfigured` means the server has no model credentials yet.
export class AskUnavailable
  extends Schema.TaggedError<AskUnavailable>()("AskUnavailable", {
    reason: Schema.Literals(["NotConfigured", "Failed"])
  })
{}

export const popularPrompts = [
  "Which peptides match my goals?",
  "Compare BPC-157 and TB-500",
  "What is GHK-Cu best for?",
  "Help me prepare for my consultation"
] as const
