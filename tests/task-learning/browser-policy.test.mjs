import assert from "node:assert/strict";
import test from "node:test";
import { assertReplayAllowed, validateBrowserUrl, validatePublicBrowserUrl, validateRecordedActions } from "../../reference/automation/browser/browser-policy.mjs";

test("browser policy allows public HTTPS and rejects unsafe destinations", () => {
  assert.equal(validateBrowserUrl("https://example.com/path#section").href, "https://example.com/path");
  for (const url of ["http://example.com", "https://localhost", "https://127.0.0.1", "https://user:secret@example.com"]) {
    assert.throws(() => validateBrowserUrl(url));
  }
  assert.equal(validateBrowserUrl("http://127.0.0.1:3456", { allowLocal: true }).hostname, "127.0.0.1");
});

test("browser policy resolves public hosts and blocks DNS answers to private networks", async () => {
  const publicUrl = await validatePublicBrowserUrl("https://example.com", { resolver: async () => [{ address: "93.184.216.34" }] });
  assert.equal(publicUrl.hostname, "example.com");
  await assert.rejects(
    () => validatePublicBrowserUrl("https://example.com", { resolver: async () => [{ address: "192.168.1.10" }] }),
    (error) => error.code === "blocked_browser_destination",
  );
});

test("browser plans retain safe values but never retain password values", () => {
  const actions = validateRecordedActions([
    { type: "fill", selector: "#name", value: "Ricardo", label: "Name" },
    { type: "fill", selector: "#password", value: "must-not-survive", secret_required: true, label: "Password" },
  ]);
  assert.equal(actions[0].value, "Ricardo");
  assert.equal("value" in actions[1], false);
  assert.throws(() => assertReplayAllowed(actions[1]), (error) => error.code === "secret_input_required");
  assert.throws(() => assertReplayAllowed({ type: "click", label: "Pay", requires_confirmation: true }), (error) => error.code === "human_confirmation_required");
});
