import { plugin as htmlServer } from "@effect/ui/html/HtmlServerVite"
import { defineConfig } from "vite"

// `vite dev` renders every page on the server per request. `vite build`
// writes the client to `dist/` and the production web handler to
// `dist-server/`, which `server.mjs` serves on Fly.
export default defineConfig({
  plugins: [
    htmlServer({ entry: "/src/entry.server.ts", serverOutDir: "dist-server" })
  ]
})
