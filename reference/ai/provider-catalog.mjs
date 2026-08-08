const PROVIDERS = Object.freeze({
  openrouter: Object.freeze({
    id: "openrouter",
    label: "OpenRouter Free",
    protocol: "openai-chat",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    default_model: "openrouter/free",
    credential_env: "OPENROUTER_API_KEY",
    free_tier: "Free-model router; limits and model availability can change.",
  }),
  groq: Object.freeze({
    id: "groq",
    label: "Groq Free",
    protocol: "openai-chat",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    default_model: "openai/gpt-oss-20b",
    credential_env: "GROQ_API_KEY",
    free_tier: "Free developer limits; rate limited by model.",
  }),
  cerebras: Object.freeze({
    id: "cerebras",
    label: "Cerebras Free",
    protocol: "openai-chat",
    endpoint: "https://api.cerebras.ai/v1/chat/completions",
    default_model: "gpt-oss-120b",
    credential_env: "CEREBRAS_API_KEY",
    free_tier: "Free inference key; daily token and request limits apply.",
  }),
  gemini: Object.freeze({
    id: "gemini",
    label: "Gemini Free",
    protocol: "gemini-generate-content",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
    default_model: "gemini-3.5-flash",
    credential_env: "GEMINI_API_KEY",
    free_tier: "Selected models are free; free-tier content may be used to improve Google products.",
  }),
  mistral: Object.freeze({
    id: "mistral",
    label: "Mistral Free",
    protocol: "openai-chat",
    endpoint: "https://api.mistral.ai/v1/chat/completions",
    default_model: "mistral-small-latest",
    credential_env: "MISTRAL_API_KEY",
    free_tier: "Free API mode; limits and model access are account dependent.",
  }),
  github: Object.freeze({
    id: "github",
    label: "GitHub Models",
    protocol: "openai-chat",
    endpoint: "https://models.github.ai/inference/chat/completions",
    default_model: "openai/gpt-4.1-mini",
    credential_env: "GITHUB_MODELS_TOKEN",
    free_tier: "Included rate-limited model usage; service remains in public preview.",
  }),
});

export const providerPriority = Object.freeze(["openrouter", "groq", "cerebras", "gemini", "mistral", "github"]);

export function getProvider(providerId) {
  return PROVIDERS[String(providerId ?? "").trim()] ?? null;
}

export function listProviders() {
  return providerPriority.map((providerId) => ({ ...PROVIDERS[providerId] }));
}
