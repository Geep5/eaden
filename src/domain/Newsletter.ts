import { Schema } from "effect"

export const NewsletterSignup = Schema.Struct({
  email: Schema.String.check(Schema.isPattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/))
})
export type NewsletterSignup = typeof NewsletterSignup.Type

export class NewsletterUnavailable
  extends Schema.TaggedError<NewsletterUnavailable>()("NewsletterUnavailable", {
    reason: Schema.Literals(["NotConfigured", "Failed"])
  })
{}
