import type { BuiltMarketplaceEnsurer } from "../../../contract/built-marketplace.js";
import type { InstallationMarketplaceRegistry } from "../../../ports/marketplace-sources.js";
import type { PluginTranslation } from "../../../ports/plugin/plugin-translation.js";

export interface BuiltMaterializationDeps {
  ensureBuilt: BuiltMarketplaceEnsurer;
  marketplaceRegistry: InstallationMarketplaceRegistry;
  homedir: () => string;
  translate: PluginTranslation;
  /** The platform whose path rules spell a built file's relative path. */
  platform: string;
}
