import { getProvider, listProviders, providerPriority } from "./provider-catalog.mjs";

export class InMemoryAiCredentialVault {
  #configurations = new Map();

  constructor({ environment = process.env, persistentStore = null } = {}) {
    this.persistentStore = persistentStore;
    for (const provider of listProviders()) {
      const persisted = persistentStore?.load(provider.id);
      if (persisted) {
        this.#configurations.set(provider.id, Object.freeze({
          provider: provider.id,
          api_key: normalizeSecret(persisted.api_key),
          model: normalizeModel(persisted.model || provider.default_model),
          source: "macos_keychain",
        }));
      }
      const apiKey = environment?.[provider.credential_env];
      if (typeof apiKey === "string" && apiKey.trim()) {
        this.#configurations.set(provider.id, Object.freeze({
          provider: provider.id,
          api_key: normalizeSecret(apiKey),
          model: provider.default_model,
          source: "environment",
        }));
      }
    }
  }

  configure({ provider, api_key: apiKey, model }) {
    const definition = getProvider(provider);
    if (!definition) throw aiConfigError("unsupported_ai_provider", "The selected AI provider is not supported");
    let configuration = Object.freeze({
      provider: definition.id,
      api_key: normalizeSecret(apiKey),
      model: normalizeModel(model || definition.default_model),
      source: "session",
    });
    if (this.persistentStore) {
      this.persistentStore.save(definition.id, configuration);
      configuration = Object.freeze({ ...configuration, source: "macos_keychain" });
    }
    this.#configurations.set(definition.id, configuration);
    return this.publicConfiguration(configuration);
  }

  remove(provider) {
    const definition = getProvider(provider);
    if (!definition) throw aiConfigError("unsupported_ai_provider", "The selected AI provider is not supported");
    this.persistentStore?.remove(definition.id);
    this.#configurations.delete(definition.id);
    return this.status();
  }

  configured(provider) {
    const configuration = this.#configurations.get(provider);
    return configuration ? { ...configuration } : null;
  }

  candidates(preferredProvider = "auto") {
    if (preferredProvider && preferredProvider !== "auto") {
      const configuration = this.configured(preferredProvider);
      if (!configuration) throw aiConfigError("ai_provider_not_configured", "The selected AI provider is not configured");
      return [configuration];
    }
    return providerPriority.map((provider) => this.configured(provider)).filter(Boolean);
  }

  publicConfiguration(configuration) {
    const provider = getProvider(configuration.provider);
    return {
      provider: configuration.provider,
      label: provider.label,
      model: configuration.model,
      configured: true,
      credential_source: configuration.source,
    };
  }

  status() {
    const providers = listProviders().map((provider) => {
      const configuration = this.#configurations.get(provider.id);
      return {
        id: provider.id,
        label: provider.label,
        default_model: provider.default_model,
        free_tier: provider.free_tier,
        configured: Boolean(configuration),
        model: configuration?.model ?? provider.default_model,
        credential_source: configuration?.source ?? null,
      };
    });
    return {
      status: providers.some((provider) => provider.configured) ? "ready" : "not_configured",
      persistence: this.persistentStore ? "macos_keychain" : "memory_only",
      providers,
    };
  }
}

function normalizeSecret(value) {
  if (typeof value !== "string") throw aiConfigError("invalid_ai_credential", "An API key is required");
  const secret = value.trim();
  if (!secret || secret.length > 8_192 || /[\r\n\0]/.test(secret)) {
    throw aiConfigError("invalid_ai_credential", "The API key format is invalid");
  }
  return secret;
}

function normalizeModel(value) {
  if (typeof value !== "string") throw aiConfigError("invalid_ai_model", "A model identifier is required");
  const model = value.trim();
  if (!model || model.length > 160 || !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]*$/.test(model)) {
    throw aiConfigError("invalid_ai_model", "The model identifier is invalid");
  }
  return model;
}

function aiConfigError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}
