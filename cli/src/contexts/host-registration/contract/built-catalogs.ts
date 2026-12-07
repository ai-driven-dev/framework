/** A catalog a host clones from Git, pinned at a ref. */
export interface HostedCatalog {
  readonly url: string;
  readonly ref: string;
}

/** Where one catalog is registered from: the directory of a tree this CLI built, or a hosted
 * catalog; `null` when it cannot be had. */
export type BuiltCatalogs<Catalog> = (catalog: Catalog) => Promise<string | HostedCatalog | null>;
