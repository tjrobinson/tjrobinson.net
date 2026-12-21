export function registerEscapeHandler(outsideContainer: HTMLElement | null, cb: () => void) {
  if (!outsideContainer) return
  function click(this: HTMLElement, e: HTMLElementEventMap["click"]) {
    if (e.target !== this) return
    e.preventDefault()
    e.stopPropagation()
    cb()
  }

  function esc(e: HTMLElementEventMap["keydown"]) {
    if (!e.key.startsWith("Esc")) return
    e.preventDefault()
    cb()
  }

  outsideContainer?.addEventListener("click", click)
  window.addCleanup(() => outsideContainer?.removeEventListener("click", click))
  document.addEventListener("keydown", esc)
  window.addCleanup(() => document.removeEventListener("keydown", esc))
}

export function removeAllChildren(node: HTMLElement) {
  while (node.firstChild) {
    node.removeChild(node.firstChild)
  }
}

// AliasRedirect emits HTML redirects which also have the link[rel="canonical"]
// containing the URL it's redirecting to.
// Extracting it here with regex is _probably_ faster than parsing the entire HTML
// with a DOMParser effectively twice (here and later in the SPA code), even if
// way less robust - we only care about our own generated redirects after all.
const canonicalRegex = /<link rel="canonical" href="([^"]*)">/

// Rebuilds a URL on the current site's origin, or throws if it points elsewhere.
// The origin is always included: a bare pathname such as "//evil.com/x" (from
// https://this.site//evil.com/x) would be fetched as a URL on another host.
export function sameOriginUrl(url: URL): string {
  if (url.origin !== window.location.origin) {
    throw new Error(`Refusing to fetch cross-origin URL ${url}`)
  }
  return `${window.location.origin}${url.pathname}${url.search}`
}

export async function fetchCanonical(url: URL): Promise<Response> {
  const res = await fetch(sameOriginUrl(url))
  if (!res.headers.get("content-type")?.startsWith("text/html")) {
    return res
  }

  // reading the body can only be done once, so we need to clone the response
  // to allow the caller to read it if it's was not a redirect
  const text = await res.clone().text()
  const [_, redirect] = text.match(canonicalRegex) ?? []
  if (!redirect) return res

  // only follow canonical redirects that stay on this site
  const target = new URL(redirect, url)
  return target.origin === window.location.origin ? fetch(sameOriginUrl(target)) : res
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
