import type { AiToolId } from "../../../shared/domain/tool.js";

/** A catalog a host clones from Git, pinned at a ref. */
export interface HostedCatalog {
  readonly url: string;
  readonly ref: string;
}

/** Where one catalog is registered from: the directory of a tree this CLI built, or a hosted
 * catalog; `null` when it cannot be had. `held` reads the hosted catalog the host already holds
 * under that name, only when asked, so a choice it confirms needs no remote. */
export type BuiltCatalogs<Catalog> = (
  catalog: Catalog,
  held: () => Promise<HostedCatalog | undefined>
) => Promise<string | HostedCatalog | null>;

/** The name a built catalog declares, the one its host registers it under; `undefined` if unreadable. */
export type BuiltCatalogHostName = (
  toolId: AiToolId,
  alias: string,
  builtDir: string
) => Promise<string | undefined>;
