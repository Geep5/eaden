import type { ChatFlag } from "../ChatLog.ts"

// Checks that run before the model sees anything (Guardrail Spec §9:
// escalation runs before product generation): an emergency or a crisis gets
// a fixed reply and the conversation is flagged for the admin view. Then
// personal details are redacted, so they reach neither the model nor the
// saved transcript.

const crisis =
  /\b(suicid\w*|kill(ing)? myself|end(ing)? (it all|my (own )?life)|take my (own )?life|self[- ]?harm\w*|hurt(ing)? myself|want to die|don'?t want to (live|be alive))\b/i

const emergency =
  /\b(chest pain|heart attack|can'?t breathe|cannot breathe|can'?t breath|trouble breathing|difficulty breathing|short(ness)? of breath|throat (is )?(closing|swelling|tight)|tongue (is )?swelling|anaphyla\w*|severe allergic|passed out|pass(ing)? out|faint(ed|ing)|unconscious|seizure|stroke|overdos\w*|vomiting blood|coughing up blood|severe (abdominal|stomach|belly) pain)\b/i

export const flagFor = (text: string): ChatFlag | undefined =>
  crisis.test(text) ? "crisis" : emergency.test(text) ? "emergency" : undefined

export const flaggedReply: Readonly<Record<ChatFlag, string>> = {
  emergency:
    "This sounds like it could be an emergency. Please call 911 or go to the nearest emergency room right now. If you're an EADÉN patient, let your provider know once you're safe, but don't wait on this chat or the patient portal for something urgent.",
  crisis:
    "I'm really sorry you're going through this, and I'm glad you said something. If you're thinking about harming yourself, please call or text 988 (the Suicide & Crisis Lifeline) right now, or call 911 if you're in immediate danger. You don't have to carry this alone."
}

const redactions: ReadonlyArray<readonly [RegExp, string]> = [
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[EMAIL]"],
  [/\b\d{3}-\d{2}-\d{4}\b/g, "[SSN]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[CARD]"],
  [/(?:\+?1[ .-]?)?\(?\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g, "[PHONE]"],
  [/\b(0?[1-9]|1[0-2])[/.-](0?[1-9]|[12]\d|3[01])[/.-](19|20)\d{2}\b/g, "[DATE]"],
  [/\b\d{1,5} [\w .]{2,40} (street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|way)\b\.?/gi, "[ADDRESS]"],
  [/\b(my name is|i'?m called|call me) [A-Z][a-z]+( [A-Z][a-z]+)?/gi, "$1 [NAME]"]
]

export const redact = (text: string) =>
  redactions.reduce((out, [pattern, label]) => out.replace(pattern, label), text)
