import assert from "node:assert/strict";
import test from "node:test";
import { MacOsKeychainCredentialStore, createMacOsKeychainCredentialStore } from "../../reference/ai/macos-keychain-credential-store.mjs";

test("macOS Keychain store saves secrets through stdin instead of process arguments", () => {
  const calls = [];
  const runner = (args, options = {}) => {
    calls.push({ args, options });
    if (args[0] === "find-generic-password") return JSON.stringify({ api_key: "stored-secret", model: "test-model" });
    return "";
  };
  const store = new MacOsKeychainCredentialStore({ platform: "darwin", service: "test.neuronet.ai", runner });
  store.save("groq", { api_key: "stored-secret", model: "test-model" });
  assert.equal(calls[0].args.at(-1), "-w");
  assert.equal(calls[0].args.includes("stored-secret"), false);
  assert.match(calls[0].options.input, /stored-secret/);
  assert.equal(calls[0].options.input.split("\n").filter(Boolean).length, 2);
  assert.deepEqual(store.load("groq"), { api_key: "stored-secret", model: "test-model" });
  store.remove("groq");
  assert.equal(calls[2].args[0], "delete-generic-password");
});

test("macOS Keychain store treats a missing item as unconfigured", () => {
  const missing = Object.assign(new Error("not found"), { status: 44 });
  const store = new MacOsKeychainCredentialStore({ platform: "darwin", runner() { throw missing; } });
  assert.equal(store.load("groq"), null);
  assert.doesNotThrow(() => store.remove("groq"));
  assert.equal(createMacOsKeychainCredentialStore({ platform: "linux" }), null);
});
