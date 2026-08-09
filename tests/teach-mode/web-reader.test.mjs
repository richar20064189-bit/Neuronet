import assert from "node:assert/strict";
import test from "node:test";
import { SafeWebReader, validateHttpsUrlSyntax } from "../../reference/automation/web-reader.mjs";

const publicResolver = async () => [{ address: "93.184.216.34", family: 4 }];

test("safe web reader extracts a title, text match and content fingerprint", async () => {
  const reader = new SafeWebReader({
    resolver: publicResolver,
    fetchImpl: async () => new Response(`<!doctype html><title>Daily Prices</title><style>hidden</style><main>Product A: In stock. Product B: out of stock.</main>`, {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
  });
  const output = await reader.read({ url: "https://example.com/prices#today", match: "out of stock" });
  assert.equal(output.url, "https://example.com/prices");
  assert.equal(output.title, "Daily Prices");
  assert.equal(output.match_found, true);
  assert.equal(output.occurrences, 1);
  assert.match(output.excerpt, /Product A: In stock/);
  assert.match(output.content_sha256, /^[a-f0-9]{64}$/);
  assert.equal(output.extraction, "http");
});

test("safe web reader falls back to an isolated browser for JavaScript interstitials", async () => {
  let fallbackCalls = 0;
  const reader = new SafeWebReader({
    resolver: publicResolver,
    fetchImpl: async () => new Response("<title>&nbsp;</title><script>triggerInterstitialChallenge()</script>", { headers: { "content-type": "text/html" } }),
    browserFallback: {
      async read(input) {
        fallbackCalls += 1;
        assert.equal(input.url, "https://www.amazon.com/s?k=computers");
        return {
          url: input.url,
          title: "Amazon.com : computers",
          checked_at: "2026-08-09T00:00:00.000Z",
          match: null,
          match_found: null,
          occurrences: null,
          excerpt: "Computers on sale",
          content_sha256: "b".repeat(64),
          bytes: 17,
          truncated: false,
          extraction: "browser",
        };
      },
    },
  });
  const output = await reader.read({ url: "https://www.amazon.com/s?k=computers" });
  assert.equal(fallbackCalls, 1);
  assert.equal(output.extraction, "browser");
  assert.match(output.excerpt, /Computers on sale/);
});

test("safe web reader blocks local, private and credentialed destinations", async () => {
  for (const url of ["http://example.com", "https://localhost/x", "https://127.0.0.1/x", "https://[::1]/x", "https://user:pass@example.com", "https://example.com:8443/x"]) {
    assert.throws(() => validateHttpsUrlSyntax(url), { code: /invalid_web_url|blocked_web_destination/ });
  }
  const reader = new SafeWebReader({
    resolver: async () => [{ address: "10.0.0.4", family: 4 }],
    fetchImpl: async () => { throw new Error("must not fetch"); },
  });
  await assert.rejects(() => reader.read({ url: "https://internal.example" }), { code: "blocked_web_destination" });
});

test("safe web reader validates redirects and safely truncates oversized responses", async () => {
  const redirecting = new SafeWebReader({
    resolver: publicResolver,
    fetchImpl: async () => new Response(null, { status: 302, headers: { location: "https://localhost/private" } }),
  });
  await assert.rejects(() => redirecting.read({ url: "https://example.com" }), { code: "blocked_web_destination" });

  const oversized = new SafeWebReader({
    resolver: publicResolver,
    fetchImpl: async () => new Response("x".repeat(1024 * 1024 + 1), { headers: { "content-type": "text/plain" } }),
  });
  const output = await oversized.read({ url: "https://example.com" });
  assert.equal(output.truncated, true);
  assert.equal(output.bytes, 1024 * 1024);
  assert.equal(output.excerpt.length, 1200);
});
