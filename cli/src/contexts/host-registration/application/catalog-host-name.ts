import { resolve } from "node:path";
import { builtMarketplaceDir } from "../../../shared/domain/layout/aidd-layout.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { Logger } from "../../../shared/ports/logger.js";
import type { BuiltCatalogHostName } from "../contract/built-catalogs.js";
import { nativeActivationWarning } from "../contract/native-activation-warning.js";
import { refOnHostName } from "../domain/record/host-ref.js";
import { registersByProvenRefs } from "../domain/settings-declaration.js";
import type { CatalogIdentityReader } from "../ports/catalog-identity-reader.js";
import type { CatalogProbeTool } from "../ports/host-tool.js";

/** The name the catalog built at a directory declares, the one its host registers it under. */
export type CatalogHostName = (toolId: AiToolId, builtDir: string) => Promise<string | undefined>;

export function catalogHostNameOf(
  identities: CatalogIdentityReader,
  profileOf: (toolId: AiToolId) => CatalogProbeTool
): CatalogHostName {
  return async (toolId, builtDir) => (await identities.read(profileOf(toolId), builtDir))?.name;
}

/** An unreadable catalog name enables nothing, and says so: the host would not know the ref. */
export function warnedHostNameOf(read: CatalogHostName, logger: Logger): BuiltCatalogHostName {
  return async (toolId, alias, builtDir) => {
    const name = await read(toolId, builtDir);
    if (name === undefined)
      logger.warn(
        nativeActivationWarning(
          `${toolId}: marketplace '${alias}' built at ${builtDir} declares no readable name, so its plugins were not enabled in the project settings. Give its catalog a "name", then sync the project again.`
        )
      );
    return name;
  };
}

export interface EnabledEntryQuery {
  readonly toolId: AiToolId;
  readonly settings: { requiresNativeProof(): boolean };
  readonly plugin: { readonly name: string; readonly marketplace: string };
  readonly projectRoot: string;
  readonly hostRef: string | undefined;
}

/** The entry that enabled a plugin, keyed as sync keys it: by the name its built catalog declares. */
export function enabledEntryOf(read: CatalogHostName) {
  return async ({ toolId, settings, plugin, projectRoot, hostRef }: EnabledEntryQuery) => {
    if (hostRef !== undefined) return hostRef;
    if (registersByProvenRefs(settings)) return undefined;
    const hostName = await read(
      toolId,
      resolve(builtMarketplaceDir(projectRoot, plugin.marketplace, toolId))
    );
    return refOnHostName(plugin.name, hostName ?? plugin.marketplace);
  };
}
