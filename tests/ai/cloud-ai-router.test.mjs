import assert from "node:assert/strict";
import test from "node:test";
import { CloudAiRouter } from "../../reference/ai/cloud-ai-router.mjs";
import { InMemoryAiCredentialVault } from "../../reference/ai/credential-vault.mjs";

const validDraft = {
  supported: true,
  unsupported_reason: null,
  name: "Daily availability",
  summary: "Read a public page and check its availability text.",
  schedule: { kind: "daily", time: "08:00" },
  steps: [{ agent: "web-reader", capability: "web.read", action: { type: "web.read", url: "https://example.com/status", match: "available", app: null, content: null, operations: null } }],
  assumptions: ["The page is public."],
  risks: ["The page layout may change."],
};

test("OpenAI-compatible free provider executes a real request shape and parses its draft", async () => {
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  vault.configure({ provider: "groq", api_key: "groq-secret" });
  let observed;
  const router = new CloudAiRouter({
    vault,
    fetchImpl: async (url, init) => {
      observed = { url, init, body: JSON.parse(init.body) };
      return Response.json({ choices: [{ message: { content: JSON.stringify(validDraft) } }] });
    },
  });
  const result = await router.generateWorkflow({ instruction: "Every day at 08:00 check https://example.com/status", provider: "groq" });
  assert.equal(result.provider, "groq");
  assert.equal(result.draft.name, "Daily availability");
  assert.equal(observed.url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(observed.init.headers.authorization, "Bearer groq-secret");
  assert.equal(observed.body.response_format.type, "json_schema");
  assert.equal(observed.body.response_format.json_schema.strict, true);
  assert.equal(observed.body.response_format.json_schema.schema.additionalProperties, false);
  assert.equal(observed.body.response_format.json_schema.schema.properties.steps.items.properties.action.required.includes("operations"), true);
  assert.equal(observed.body.response_format.json_schema.schema.properties.steps.items.properties.action.properties.operations.items.additionalProperties, false);
  assert.match(observed.body.messages[0].content, /Computer control is local and allowlisted/);
  assert.match(observed.body.messages[0].content, /Required JSON Schema/);
  assert.match(observed.body.messages[0].content, /"required":\["supported","unsupported_reason","name","summary","schedule","steps","assumptions","risks"\]/);
});

test("automatic routing falls back after a rate-limited provider", async () => {
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  vault.configure({ provider: "openrouter", api_key: "router-key" });
  vault.configure({ provider: "cerebras", api_key: "cerebras-key" });
  const calls = [];
  const router = new CloudAiRouter({
    vault,
    fetchImpl: async (url) => {
      calls.push(url);
      if (url.includes("openrouter")) return Response.json({ error: "rate limited" }, { status: 429 });
      return Response.json({ choices: [{ message: { content: JSON.stringify(validDraft) } }] });
    },
  });
  const result = await router.generateWorkflow({ instruction: "Create a safe daily website availability check" });
  assert.equal(result.provider, "cerebras");
  assert.equal(calls.length, 2);
});

test("Gemini free provider uses structured JSON without putting its key in the URL", async () => {
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  vault.configure({ provider: "gemini", api_key: "gemini-secret" });
  let observed;
  const router = new CloudAiRouter({
    vault,
    fetchImpl: async (url, init) => {
      observed = { url, init, body: JSON.parse(init.body) };
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(validDraft) }] } }] });
    },
  });
  await router.generateWorkflow({ instruction: "Create a safe daily website availability check", provider: "gemini" });
  assert.equal(observed.url.includes("gemini-secret"), false);
  assert.equal(observed.init.headers["x-goog-api-key"], "gemini-secret");
  assert.equal(observed.body.generationConfig.responseMimeType, "application/json");
  assert.equal(observed.body.generationConfig.responseJsonSchema.additionalProperties, false);
});

test("provider failures return safe errors without response bodies or keys", async () => {
  const vault = new InMemoryAiCredentialVault({ environment: {} });
  vault.configure({ provider: "groq", api_key: "never-return-this-key" });
  const router = new CloudAiRouter({ vault, fetchImpl: async () => Response.json({ stack: "private stack", token: "provider-token" }, { status: 500 }) });
  await assert.rejects(
    router.generateWorkflow({ instruction: "Create a safe daily website availability check", provider: "groq" }),
    (error) => error.code === "ai_provider_error" && !JSON.stringify(error).includes("never-return-this-key") && !error.message.includes("provider-token"),
  );
});
