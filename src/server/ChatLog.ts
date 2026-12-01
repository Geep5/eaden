import type { ChatRole } from "#domain/Ask"
import { Config, Context, Effect, Layer, PubSub, Schedule, Stream } from "effect"
import { randomUUID } from "node:crypto"
import { SiteDatabase } from "./SiteDatabase.ts"

// Ask EADÉN transcripts, for the admin chat viewer: anonymous (no account,
// no IP), personal details already redacted, deleted after
// CHAT_RETENTION_DAYS (default 90). Every saved message is also published,
// so the viewer updates live.

export type ChatFlag = "emergency" | "crisis"

export interface ChatEntry {
  readonly role: ChatRole
  readonly content: string
  readonly flag?: ChatFlag | undefined
}

export interface ChatSummary {
  readonly id: string
  readonly startedAt: number
  readonly lastAt: number
  readonly flag: ChatFlag | null
  readonly messages: number
  readonly preview: string
}

export interface ChatLine {
  readonly role: ChatRole
  readonly content: string
  readonly createdAt: number
}

export interface ChatEvent {
  readonly conversationId: string
  readonly flag: ChatFlag | null
  readonly line: ChatLine
}

const schema = `
CREATE TABLE IF NOT EXISTS chat_conversation (
  id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  flag TEXT
);
CREATE INDEX IF NOT EXISTS chat_conversation_last_at ON chat_conversation (last_at);
CREATE TABLE IF NOT EXISTS chat_message (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id TEXT NOT NULL REFERENCES chat_conversation (id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_message_conversation ON chat_message (conversation_id, id);
`

export class ChatLog extends Context.Service<ChatLog, {
  // Saves the entries to the conversation (a new one when `id` is null or
  // unknown) and answers its id.
  record(
    id: string | null,
    entries: ReadonlyArray<ChatEntry>
  ): Effect.Effect<string>
  readonly recent: Effect.Effect<ReadonlyArray<ChatSummary>>
  transcript(id: string): Effect.Effect<ReadonlyArray<ChatLine> | null>
  readonly events: Stream.Stream<ChatEvent>
}>()("eaden/ChatLog") {
  static readonly layer = Layer.effect(
    ChatLog,
    Effect.gen(function*() {
      const db = yield* SiteDatabase
      const retentionDays = yield* Config.Number("CHAT_RETENTION_DAYS").pipe(
        Config.withDefault(90)
      )
      db.exec(schema)
      const pubsub = yield* PubSub.unbounded<ChatEvent>()

      const exists = db.prepare("SELECT flag FROM chat_conversation WHERE id = ?")
      const create = db.prepare(
        "INSERT INTO chat_conversation (id, started_at, last_at, flag) VALUES (?, ?, ?, NULL)"
      )
      const touch = db.prepare(
        "UPDATE chat_conversation SET last_at = ?, flag = COALESCE(?, flag) WHERE id = ?"
      )
      const insert = db.prepare(
        "INSERT INTO chat_message (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)"
      )
      const recent = db.prepare(`
        SELECT c.id, c.started_at, c.last_at, c.flag,
          (SELECT COUNT(*) FROM chat_message m WHERE m.conversation_id = c.id) AS messages,
          (SELECT content FROM chat_message m WHERE m.conversation_id = c.id AND m.role = 'user'
            ORDER BY m.id LIMIT 1) AS preview
        FROM chat_conversation c ORDER BY c.last_at DESC LIMIT 200`)
      const lines = db.prepare(
        "SELECT role, content, created_at FROM chat_message WHERE conversation_id = ? ORDER BY id"
      )
      const purge = db.prepare("DELETE FROM chat_conversation WHERE last_at < ?")

      // Hourly, and once at start.
      yield* Effect.sync(() =>
        purge.run(Date.now() - retentionDays * 86_400_000)
      ).pipe(
        Effect.repeat(Schedule.spaced("1 hour")),
        Effect.forkScoped
      )

      return ChatLog.of({
        record: (id, entries) =>
          Effect.suspend(() => {
            const now = Date.now()
            const known = id === null ? undefined : exists.get(id)
            const conversationId = id !== null && known !== undefined ? id : randomUUID()
            if (known === undefined) create.run(conversationId, now, now)
            const flag = entries.find((e) => e.flag !== undefined)?.flag ?? null
            touch.run(now, flag, conversationId)
            const saved = entries.map((entry): ChatEvent => {
              insert.run(conversationId, entry.role, entry.content, now)
              return {
                conversationId,
                flag: flag ??
                  ((known?.flag as ChatFlag | null | undefined) ?? null),
                line: { role: entry.role, content: entry.content, createdAt: now }
              }
            })
            return PubSub.publishAll(pubsub, saved).pipe(Effect.as(conversationId))
          }),
        recent: Effect.sync(() =>
          recent.all().map((row): ChatSummary => ({
            id: String(row.id),
            startedAt: Number(row.started_at),
            lastAt: Number(row.last_at),
            flag: (row.flag as ChatFlag | null) ?? null,
            messages: Number(row.messages),
            preview: String(row.preview ?? "")
          }))
        ),
        transcript: (id) =>
          Effect.sync(() =>
            exists.get(id) === undefined
              ? null
              : lines.all(id).map((row): ChatLine => ({
                role: row.role as ChatRole,
                content: String(row.content),
                createdAt: Number(row.created_at)
              }))
          ),
        events: Stream.fromPubSub(pubsub)
      })
    })
  )
}
