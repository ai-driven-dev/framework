import type { PluginSource } from "../../../shared/domain/plugin/source.js";
import type { Scope } from "../../../shared/domain/scope.js";
import { FRAMEWORK_MARKETPLACE_NAME } from "../contract/marketplace.js";
import { Marketplace } from "../domain/marketplace.js";
import type { MarketplaceRegistry } from "../ports/marketplace-registry.js";

export interface RegisterFrameworkMarketplaceRequest {
  projectRoot: string;
  force?: boolean;
  frameworkPath?: string;
  /** Explicit plugin source: when provided, deriveSource() is skipped. */
  pluginSource?: PluginSource;
}

export interface RegisterFrameworkMarketplaceResult {
  registered: boolean;
  /** Always "user" today, since a project-scope entry is migrated unconditionally. */
  scope: Scope;
}

/** Registering the bundled framework marketplace. */
export class RegisterFrameworkMarketplace {
  constructor(private readonly registry: MarketplaceRegistry) {}

  async execute(
    options: RegisterFrameworkMarketplaceRequest
  ): Promise<RegisterFrameworkMarketplaceResult> {
    const list = await this.registry.list(options.projectRoot);
    const found = list.find((m) => m.name === FRAMEWORK_MARKETPLACE_NAME);
    const source = options.pluginSource ?? this.deriveSource(options.frameworkPath);
    if (found?.scope === "project") {
      // A project-scope entry is retired even with `--force`: left in place it would hide the user-scope entry from every `list()`.
      await this.registry.delete(options.projectRoot, FRAMEWORK_MARKETPLACE_NAME, "project");
    } else if (found !== undefined && (!options.force || found.isSourcedFrom(source))) {
      return { registered: false, scope: found.scope };
    }
    // Machine scope: codex and copilot refuse a second source under one name, and claude would repoint the machine at the last project's `setup`.
    const marketplace = Marketplace.create({
      name: FRAMEWORK_MARKETPLACE_NAME,
      source,
      scope: "user",
      addedAt: found?.addedAt ?? new Date().toISOString(),
    });
    await this.registry.save(options.projectRoot, marketplace);
    return { registered: true, scope: marketplace.scope };
  }

  private deriveSource(frameworkPath?: string): PluginSource {
    return { kind: "local", path: frameworkPath ?? "." };
  }
}
