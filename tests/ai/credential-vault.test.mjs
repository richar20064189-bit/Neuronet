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

test("AI credential vault restores configurations from persistent storage after restart", () => {
  const records = new Map();
  const persistentStore = {
    load(provider) { return records.get(provider) ?? null; },
    save(provider, configuration) { records.set(provider, { api_key: configuration.api_key, model: configuration.model }); },
    remove(provider) { records.delete(provider); },
  };
  const first = new InMemoryAiCredentialVault({ environment: {}, persistentStore });
  const configured = first.configure({ provider: "groq", api_key: "persistent-secret", model: "openai/gpt-oss-20b" });
  assert.equal(configured.credential_source, "macos_keychain");
  assert.equal(first.status().persistence, "macos_keychain");

  const restarted = new InMemoryAiCredentialVault({ environment: {}, persistentStore });
  assert.equal(restarted.configured("groq").api_key, "persistent-secret");
  assert.equal(restarted.status().providers.find((provider) => provider.id === "groq").configured, true);
  restarted.remove("groq");
  assert.equal(records.has("groq"), false);
});
