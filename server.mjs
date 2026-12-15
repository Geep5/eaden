// Production server for Fly: serves the client build from `dist/` and passes
// every other request to the web handler `vite build` writes to
// `dist-server/` (pages and `/api`).
import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { createServer } from "node:http"
import { extname, join, normalize, sep } from "node:path"
import { Readable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { fileURLToPath } from "node:url"
import { dispose, handler } from "./dist-server/index.js"

const root = fileURLToPath(new URL("./dist/", import.meta.url))
const port = Number(process.env.PORT ?? 3000)

const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=utf-8",
  ".woff2": "font/woff2"
}

// A file under `dist/`, never `index.html`: pages are rendered per request.
const staticFile = async (pathname) => {
  if (pathname === "/" || pathname.endsWith(".html")) return undefined
  const path = normalize(join(root, decodeURIComponent(pathname)))
  if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) return undefined
  const info = await stat(path).catch(() => undefined)
  return info?.isFile() ? { path, size: info.size } : undefined
}

const toRequest = (req) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`)
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) value.forEach((v) => headers.append(name, v))
    else if (value !== undefined) headers.set(name, value)
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD"
  return new Request(url, {
    method: req.method,
    headers,
    body: hasBody ? Readable.toWeb(req) : undefined,
    duplex: hasBody ? "half" : undefined
  })
}

const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url ?? "/", "http://localhost")
    const file = req.method === "GET" || req.method === "HEAD"
      ? await staticFile(pathname)
      : undefined
    if (file !== undefined) {
      // A single byte range (`bytes=start-end`), which Safari needs to play
      // video; anything else gets the whole file.
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "")
      const start = range === null
        ? 0
        : range[1] === ""
        ? Math.max(0, file.size - Number(range[2]))
        : Number(range[1])
      const end = range === null || range[2] === "" || range[1] === ""
        ? file.size - 1
        : Math.min(Number(range[2]), file.size - 1)
      if (range !== null && (start > end || start >= file.size)) {
        res.writeHead(416, { "content-range": `bytes */${file.size}` })
        return res.end()
      }
      res.writeHead(range === null ? 200 : 206, {
        "content-type": types[extname(file.path)] ?? "application/octet-stream",
        "content-length": end - start + 1,
        "accept-ranges": "bytes",
        ...(range === null
          ? {}
          : { "content-range": `bytes ${start}-${end}/${file.size}` }),
        // Vite fingerprints `/assets`; everything else may change per deploy.
        "cache-control": pathname.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "public, max-age=3600"
      })
      if (req.method === "HEAD") return res.end()
      return await pipeline(createReadStream(file.path, { start, end }), res)
    }
    const response = await handler(toRequest(req))
    const headers = Object.fromEntries(response.headers)
    const cookies = response.headers.getSetCookie()
    if (cookies.length > 0) headers["set-cookie"] = cookies
    res.writeHead(response.status, headers)
    if (response.body === null || req.method === "HEAD") return res.end()
    await pipeline(Readable.fromWeb(response.body), res)
  } catch (error) {
    console.error(error)
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain" })
    res.end("Internal Server Error")
  }
})

server.listen(port, "0.0.0.0", () => {
  console.log(`EADÉN listening on http://0.0.0.0:${port}`)
})

const shutdown = () => {
  server.close(async () => {
    await dispose()
    process.exit(0)
  })
}
process.on("SIGTERM", shutdown)
process.on("SIGINT", shutdown)
