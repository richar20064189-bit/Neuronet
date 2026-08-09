import { execFileSync } from "node:child_process";

const SECURITY_PATH = "/usr/bin/security";
const DEFAULT_SERVICE = "com.neuronet.console.ai";

export class MacOsKeychainCredentialStore {
  constructor({ platform = process.platform, service = DEFAULT_SERVICE, runner = runSecurity } = {}) {
    this.platform = platform;
    this.service = service;
    this.runner = runner;
  }

  get available() {
    return this.platform === "darwin";
  }

  load(provider) {
    if (!this.available) return null;
    try {
      const output = this.runner(["find-generic-password", "-s", this.service, "-a", provider, "-w"]);
      const value = JSON.parse(String(output).trim());
      if (!value || typeof value.api_key !== "string" || typeof value.model !== "string") return null;
      return { api_key: value.api_key, model: value.model };
    } catch (error) {
      if (error?.status === 44) return null;
      throw credentialStoreError("AI credentials could not be read from macOS Keychain");
    }
  }

  save(provider, configuration) {
    if (!this.available) throw credentialStoreError("Persistent AI credentials require macOS Keychain");
    const payload = JSON.stringify({ api_key: configuration.api_key, model: configuration.model });
    try {
      this.runner([
        "add-generic-password",
        "-U",
        "-s", this.service,
        "-a", provider,
        "-l", `NeuroNet AI — ${provider}`,
        "-X", Buffer.from(payload, "utf8").toString("hex"),
      ]);
    } catch {
      throw credentialStoreError("AI credentials could not be saved in macOS Keychain");
    }
  }

  remove(provider) {
    if (!this.available) return;
    try {
      this.runner(["delete-generic-password", "-s", this.service, "-a", provider]);
    } catch (error) {
      if (error?.status !== 44) throw credentialStoreError("AI credentials could not be removed from macOS Keychain");
    }
  }
}

export function createMacOsKeychainCredentialStore(options = {}) {
  const store = new MacOsKeychainCredentialStore(options);
  return store.available ? store : null;
}

function runSecurity(args) {
  return execFileSync(SECURITY_PATH, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function credentialStoreError(message) {
  const error = new Error(message);
  error.code = "ai_credential_store_error";
  return error;
}
