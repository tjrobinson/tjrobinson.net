import test, { afterEach, beforeEach, describe } from "node:test"
import assert from "node:assert"
import { fetchCanonical, sameOriginUrl } from "./util"

const origin = "https://example.com"
const realWindow = globalThis.window
const realFetch = globalThis.fetch

beforeEach(() => {
  globalThis.window = { location: { origin } } as unknown as typeof globalThis.window
})

afterEach(() => {
  globalThis.window = realWindow
  globalThis.fetch = realFetch
})

describe("sameOriginUrl", () => {
  test("keeps the path and query of same-origin URLs", () => {
    assert.strictEqual(sameOriginUrl(new URL("/a/b?c=d#e", origin)), `${origin}/a/b?c=d`)
  })

  test("refuses cross-origin URLs", () => {
    assert.throws(() => sameOriginUrl(new URL("https://evil.com/x")))
  })

  test("stays on this site when the path starts with a double slash", () => {
    const result = sameOriginUrl(new URL(`${origin}//evil.com/x`))
    assert.strictEqual(new URL(result, origin).origin, origin)
  })
})

describe("fetchCanonical", () => {
  // Serves a page whose canonical link is `canonical`, and records what is requested
  function stubFetch(canonical: string): string[] {
    const requested: string[] = []
    globalThis.fetch = async (input) => {
      requested.push(new URL(String(input), origin).href)
      return new Response(`<link rel="canonical" href="${canonical}">`, {
        headers: { "content-type": "text/html" },
      })
    }
    return requested
  }

  test("follows a canonical redirect on this site", async () => {
    const requested = stubFetch("/target")
    await fetchCanonical(new URL("/alias", origin))
    assert.deepStrictEqual(requested, [`${origin}/alias`, `${origin}/target`])
  })

  test("doesn't follow a canonical redirect to another site", async () => {
    const requested = stubFetch("https://evil.com/x")
    await fetchCanonical(new URL("/alias", origin))
    assert.deepStrictEqual(requested, [`${origin}/alias`])
  })

  test("doesn't leave this site via a double-slash canonical path", async () => {
    const requested = stubFetch(`${origin}//evil.com/x`)
    await fetchCanonical(new URL("/alias", origin))
    assert.deepStrictEqual(requested, [`${origin}/alias`, `${origin}//evil.com/x`])
  })
})
