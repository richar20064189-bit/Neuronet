import assert from "node:assert/strict";
import test from "node:test";
import { InMemoryAiCredentialVault } from "../../reference/ai/credential-vault.mjs";

test("AI credential vault reports configuration without exposing credentials", () => {
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  const result = vault.configure({ provider: "groq", api_key: "groq-super-secret", model: "openai/gpt-oss-20b" });
  assert.equal(result.provider, "groq");
  assert.equal(result.model, "openai/gpt-oss-20b");
  assert.equal(JSON.stringify(vault.status()).includes("groq-super-secret"), false);
  assert.equal(vault.status().providers.find((provider) => provider.id === "groq").configured, true);
});

test("AI credential vault supports automatic fallback order and removal", () => {
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  vault.configure({ provider: "cerebras", api_key: "cerebras-key" });
  vault.configure({ provider: "openrouter", api_key: "openrouter-key" });
  assert.deepEqual(vault.candidates().map((entry) => entry.provider), ["openrouter", "cerebras"]);
  vault.remove("openrouter");
  assert.deepEqual(vault.candidates().map((entry) => entry.provider), ["cerebras"]);
});

test("AI credential vault rejects unsupported providers and control characters", () => {
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  assert.throws(() => vault.configure({ provider: "unknown", api_key: "key" }), { code: "unsupported_ai_provider" });
  assert.throws(() => vault.configure({ provider: "groq", api_key: "secret\nheader" }), { code: "invalid_ai_credential" });
});
