import type { AiToolId } from "../../../shared/domain/tool.js";

/** Builds the tree one catalog is registered from; `null` when it cannot be built. */
export type BuiltCatalogs<Catalog> = (catalog: Catalog) => Promise<string | null>;

/** The name a built catalog declares, the one its host registers it under; `undefined` if unreadable. */
export type BuiltCatalogHostName = (
  toolId: AiToolId,
  alias: string,
  builtDir: string
) => Promise<string | undefined>;
