import { Config, Context, Effect, Layer } from "effect"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { DatabaseSync } from "node:sqlite"

// The site's own data (accounts, Ask EADÉN transcripts) in one SQLite file:
// on Fly, the `eaden_data` volume. One connection for the process; node's
// SQLite is synchronous, so its calls never interleave.

export class SiteDatabase extends Context.Service<SiteDatabase, DatabaseSync>()(
  "eaden/SiteDatabase"
) {
  static readonly layer = Layer.effect(
    SiteDatabase,
    Effect.gen(function*() {
      const path = yield* Config.String("DATABASE_PATH").pipe(
        Config.withDefault(".data/site.db")
      )
      return yield* Effect.acquireRelease(
        Effect.sync(() => {
          mkdirSync(dirname(path), { recursive: true })
          const db = new DatabaseSync(path)
          db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;")
          return db
        }),
        (db) => Effect.sync(() => db.close())
      )
    })
  )
}
