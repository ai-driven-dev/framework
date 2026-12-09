import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import type { MarketplaceSettingsInput } from "../../../tools/contract/tool-vocabulary.js";
import { NativeRegistrationConfigError } from "../../contract/host-registration.error.js";
import type {
  MarketplaceRegistrationAnswers,
  MarketplaceSettings,
} from "../../contract/native-registration-spec.js";
import type { NativeActivation } from "./native-activation.js";

export class MarketplaceRegistration implements MarketplaceRegistrationAnswers {
  readonly #settings: MarketplaceSettings;

  constructor(settings: MarketplaceSettings, activation: NativeActivation | null) {
    if (activation === null) {
      throw new NativeRegistrationConfigError(
        "marketplaceSettings requires a nativeActivation to drive the registration."
      );
    }
    this.#settings = settings;
  }

  /** The project file shared with teammates, where marketplaces are declared. */
  sharedSettingsFile(): string {
    return this.#settings.settingsPath;
  }

  /** The key under which a shared file declares its marketplaces. */
  marketplacesKey(): string {
    return this.#settings.settingsKey;
  }

  enabledPluginsKey(): string | null {
    return this.#settings.enabledPluginsKey ?? null;
  }

  /** The marketplace names a parsed settings file declares, whether as a list or as a map. */
  declaredMarketplaceNames(parsed: unknown): Set<string> {
    const value = asPlainObject(parsed)?.[this.#settings.settingsKey];
    if (Array.isArray(value)) return new Set(value.map(String));
    if (value !== null && typeof value === "object") return new Set(Object.keys(value));
    return new Set();
  }

  /** Each declared marketplace's source directory; a list or an entry with no path names none. */
  declaredMarketplaceSources(parsed: unknown): Map<string, string> {
    const declared = asPlainObject(asPlainObject(parsed)?.[this.#settings.settingsKey]);
    const sources = new Map<string, string>();
    for (const [name, entry] of Object.entries(declared ?? {})) {
      const path = asPlainObject(asPlainObject(entry)?.source)?.path;
      if (typeof path === "string") sources.set(name, path);
    }
    return sources;
  }

  declaresMarketplace(input: MarketplaceSettingsInput): boolean {
    return this.#settings.declaresMarketplace(input);
  }

  /** Whether a declarative plugin entry may only be projected once the host proved the ref. */
  requiresNativeProof(): boolean {
    return this.#settings.declarativePluginActivationRequiresNativeProof === true;
  }

  /** Kept out of `status` and the gitignore; empty when nowhere machine-local is written. */
  machineLocalFiles(): readonly string[] {
    const file = this.#settings.marketplacesSettingsPath;
    return file === null ? [] : [file];
  }
}
