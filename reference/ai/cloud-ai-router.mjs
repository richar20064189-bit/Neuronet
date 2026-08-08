import { getProvider } from "./provider-catalog.mjs";
import { workflowDraftSchema, workflowPlannerInstructions } from "./workflow-draft-schema.mjs";

const MAX_RESPONSE_BYTES = 512 * 1024;

export class CloudAiRouter {
  constructor({ vault, fetchImpl = globalThis.fetch, timeoutMs = 30_000 } = {}) {
    if (!vault) throw new TypeError("vault is required");
    if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function");
    this.vault = vault;
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  async generateWorkflow({ instruction, provider = "auto" }) {
    const prompt = normalizeInstruction(instruction);
    const candidates = this.vault.candidates(provider);
    if (!candidates.length) throw aiError("ai_provider_not_configured", "Configure at least one free AI provider first");

    const failures = [];
    for (const configuration of candidates) {
      try {
        const result = await this.#request(configuration, prompt);
        return {
          provider: configuration.provider,
          model: configuration.model,
          draft: parseJsonObject(result),
        };
      } catch (error) {
        failures.push({ provider: configuration.provider, code: safeFailureCode(error) });
        if (provider !== "auto") throw error;
      }
    }
    const error = aiError("ai_providers_unavailable", "Configured AI providers could not generate a workflow draft");
    error.failures = failures;
    throw error;
  }

  async #request(configuration, instruction) {
    const provider = getProvider(configuration.provider);
    if (!provider) throw aiError("unsupported_ai_provider", "The selected AI provider is not supported");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const request = provider.protocol === "gemini-generate-content"
        ? geminiRequest(provider, configuration, instruction)
        : openAiCompatibleRequest(provider, configuration, instruction);
      const response = await this.fetchImpl(request.url, { ...request.init, signal: controller.signal });
      const body = await boundedText(response);
      if (!response.ok) throw aiError(response.status === 429 ? "ai_rate_limited" : "ai_provider_error", `AI provider returned HTTP ${response.status}`);
      let payload;
      try { payload = JSON.parse(body); } catch { throw aiError("invalid_ai_response", "AI provider returned invalid JSON"); }
      return provider.protocol === "gemini-generate-content" ? geminiText(payload) : openAiText(payload);
    } catch (error) {
      if (error?.name === "AbortError") throw aiError("ai_timeout", "AI provider request timed out");
      if (error?.code) throw error;
      throw aiError("ai_provider_unavailable", "AI provider is unavailable");
    } finally {
      clearTimeout(timeout);
    }
  }
}

function openAiCompatibleRequest(provider, configuration, instruction) {
  const structuredInstructions = `${workflowPlannerInstructions}\n\nRequired JSON Schema:\n${JSON.stringify(workflowDraftSchema)}`;
  const supportsStrictSchema = provider.id === "openrouter" || provider.id === "groq";
  return {
    url: provider.endpoint,
    init: {
      method: "POST",
      headers: {
        authorization: `Bearer ${configuration.api_key}`,
        "content-type": "application/json",
        accept: "application/json",
        ...(provider.id === "openrouter" ? { "x-title": "NeuroNet Reference Console" } : {}),
      },
      body: JSON.stringify({
        model: configuration.model,
        messages: [
          { role: "system", content: structuredInstructions },
          { role: "user", content: instruction },
        ],
        response_format: supportsStrictSchema ? {
          type: "json_schema",
          json_schema: {
            name: "neuronet_workflow_draft",
            strict: true,
            schema: workflowDraftSchema,
          },
        } : { type: "json_object" },
        ...(provider.id === "openrouter" ? { provider: { require_parameters: true } } : {}),
        temperature: 0.1,
        max_tokens: 2_000,
      }),
    },
  };
}

function geminiRequest(provider, configuration, instruction) {
  return {
    url: `${provider.endpoint}/${encodeURIComponent(configuration.model)}:generateContent`,
    init: {
      method: "POST",
      headers: {
        "x-goog-api-key": configuration.api_key,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: workflowPlannerInstructions }] },
        contents: [{ role: "user", parts: [{ text: instruction }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: workflowDraftSchema,
          temperature: 0.1,
          maxOutputTokens: 2_000,
        },
      }),
    },
  };
}

async function boundedText(response) {
  const declared = Number(response.headers?.get?.("content-length"));
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) throw aiError("ai_response_too_large", "AI response is too large");
  const text = await response.text();
  if (Buffer.byteLength(text) > MAX_RESPONSE_BYTES) throw aiError("ai_response_too_large", "AI response is too large");
  return text;
}

function openAiText(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) return content;
  throw aiError("invalid_ai_response", "AI provider did not return workflow JSON");
}

function geminiText(payload) {
  const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part?.text).filter(Boolean).join("");
  if (typeof text === "string" && text.trim()) return text;
  throw aiError("invalid_ai_response", "Gemini did not return workflow JSON");
}

function parseJsonObject(value) {
  const content = String(value ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    const parsed = JSON.parse(content);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    return parsed;
  } catch {
    throw aiError("invalid_ai_draft", "AI returned a workflow draft that is not valid JSON");
  }
}

function normalizeInstruction(value) {
  if (typeof value !== "string") throw aiError("invalid_ai_instruction", "Describe the automation you want to create");
  const instruction = value.trim();
  if (instruction.length < 10 || instruction.length > 4_000) {
    throw aiError("invalid_ai_instruction", "The automation description must contain between 10 and 4,000 characters");
  }
  return instruction;
}

function safeFailureCode(error) {
  return typeof error?.code === "string" ? error.code : "ai_provider_unavailable";
}

function aiError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}
