// Writes dist/sitemap.xml after the client build: the site's pages, every
// Health Guide article (from src/domain/Guide.ts) and every launch product
// (from src/domain/Product.ts).
import { writeFile } from "node:fs/promises"
import { guideArticles } from "../src/domain/Guide.ts"
import { intakeUrls } from "../src/domain/Product.ts"

const site = "https://eadenwellness.com"

const products = Object.keys(intakeUrls)

const pages = [
  "/",
  "/shop",
  "/science",
  "/about",
  "/ask-eaden",
  "/guide",
  "/terms",
  "/subscription-refund-policy",
  "/privacy",
  "/telehealth-consent"
]

const url = (path, lastmod) =>
  `  <url><loc>${site}${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`

const xml = [
  `<?xml version="1.0" encoding="UTF-8"?>`,
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
  ...pages.map((path) => url(path)),
  ...products.map((handle) => url(`/products/${handle}`)),
  ...guideArticles.map((article) => url(`/guide/${article.slug}`, article.published)),
  `</urlset>`,
  ``
].join("\n")

await writeFile(new URL("../dist/sitemap.xml", import.meta.url), xml)
console.log(`sitemap.xml: ${pages.length + products.length + guideArticles.length} URLs`)
