import { resolve } from "node:path";
import {
  builtMarketplaceDir,
  userBuiltMarketplaceDir,
} from "../../../shared/domain/layout/aidd-layout.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { FileReader } from "../../../shared/ports/file-reader.js";
import type { BuiltMarketplace, MarketplaceBuilds } from "../contract/built-marketplaces.js";
import type { Marketplace } from "../domain/marketplace.js";
import type { MarketplaceRegistry } from "../ports/marketplace-registry.js";

export interface ResolveBuiltMarketplacesRequest {
  projectRoot: string;
  toolIds: readonly AiToolId[];
}

export interface ResolveBuiltMarketplacesDeps {
  readonly fs: FileReader;
  readonly registry: MarketplaceRegistry;
  /** No default: a caller with nothing real to pass would silently recompute a path this run never built. */
  readonly userCacheRoot: () => string;
  /** No default: an empty version collapses the path to its pre-version shape, silently wrong. */
  readonly currentVersion: string;
}

/** The framework marketplace is machine-scope even where the registry still records `project`. */
const isMachineScope = (marketplace: Marketplace): boolean =>
  marketplace.scope === "user" || marketplace.isFramework();

export class ResolveBuiltMarketplaces {
  constructor(private readonly deps: ResolveBuiltMarketplacesDeps) {}

  async execute(command: ResolveBuiltMarketplacesRequest): Promise<MarketplaceBuilds> {
    const registered = await this.deps.registry.list(command.projectRoot);
    const built = new Map<AiToolId, readonly BuiltMarketplace[]>();
    for (const toolId of command.toolIds) {
      const marketplaces: BuiltMarketplace[] = [];
      for (const marketplace of registered) {
        const builtDir = await this.resolvedBuiltDir(command.projectRoot, marketplace, toolId);
        if (builtDir !== undefined) marketplaces.push({ name: marketplace.name, builtDir });
      }
      built.set(toolId, marketplaces);
    }
    return {
      projectScopedNames: registered.filter((m) => !isMachineScope(m)).map((m) => m.name),
      userCacheRoot: this.deps.userCacheRoot(),
      built,
    };
  }

  /** The reserved framework name always resolves to the shared machine-scope path, even where the registry still records project scope. */
  private async resolvedBuiltDir(
    projectRoot: string,
    marketplace: Marketplace,
    toolId: AiToolId
  ): Promise<string | undefined> {
    const raw = isMachineScope(marketplace)
      ? userBuiltMarketplaceDir({
          userConfigDir: this.deps.userCacheRoot(),
          cliVersion: this.deps.currentVersion,
          marketplaceName: marketplace.name,
          target: toolId,
        })
      : builtMarketplaceDir(projectRoot, marketplace.name, toolId);
    return this.deps.fs.realpathIfResolvable(resolve(raw));
  }
}
