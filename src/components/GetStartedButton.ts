import { intakeUrls } from "#domain/Product"
import type { Html } from "@effect/ui/html"

// "Get Started": opens the product's patient intake on Rimo directly; nothing
// goes in the cart. Pass the look with `tone`: the product page's black
// button or the cards' grey one. Products without an intake render nothing.
export const GetStartedButton = <M>(
  h: Html.H<M>,
  product: { readonly handle: string; readonly title: string },
  tone: "primary" | "quiet"
) => {
  const url = intakeUrls[product.handle]
  return url !== undefined &&
    h.a.attrs({ href: url, "aria-label": `Get started with ${product.title}` })
      .class("button button-block", `button-${tone}`)
      .children("Get Started")
}
