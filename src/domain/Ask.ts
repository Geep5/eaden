import { Schema } from "effect"

export const ChatRole = Schema.Literals(["user", "assistant"])
export type ChatRole = typeof ChatRole.Type

export const ChatMessage = Schema.Struct({
  role: ChatRole,
  content: Schema.String
})
export type ChatMessage = typeof ChatMessage.Type

// `conversationId` is null on a conversation's first message; the server
// assigns one (for its saved transcript) and the page sends it back after.
export const AskRequest = Schema.Struct({
  conversationId: Schema.NullOr(Schema.String),
  messages: Schema.Array(ChatMessage)
})
export type AskRequest = typeof AskRequest.Type

export const AskReply = Schema.Struct({
  conversationId: Schema.String,
  reply: Schema.String
})
export type AskReply = typeof AskReply.Type

// `NotConfigured` means the server has no model credentials yet.
export class AskUnavailable
  extends Schema.TaggedError<AskUnavailable>()("AskUnavailable", {
    reason: Schema.Literals(["NotConfigured", "Failed"])
  })
{}

export const popularPrompts = [
  "Which peptides match my goals?",
  "What is NAD+ and why does it matter?",
  "What is GHK-Cu best for?",
  "Help me prepare for my consultation"
] as const
