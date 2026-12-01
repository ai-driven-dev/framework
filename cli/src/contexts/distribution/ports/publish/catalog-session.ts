import type { CatalogRefs } from "../../domain/publish/catalog-refs.js";

/** A commit built from a directory, and the tree it carries: equal directories give equal trees. */
export interface StagedTree {
  readonly commit: string;
  readonly tree: string;
}

/** `create` refuses a ref that exists, whatever it points at. `fast-forward` moves a ref to a
 * descendant of its commit, and makes the ref when there is none. */
export type PushMode = "create" | "fast-forward";

/** One run's view of a catalog remote. */
export interface CatalogSession {
  /** The tip of `branch` with the tags `<branch>-v*` that sit on it, and what `tag` names. */
  readRefs(request: { readonly branch: string; readonly tag: string }): Promise<CatalogRefs>;
  /** A commit over the files of `dir`, on `parent` when given. Nothing reaches the remote. */
  stageTree(request: {
    readonly dir: string;
    readonly parent?: string;
    readonly message: string;
  }): Promise<StagedTree>;
  /** Pushes a staged or fetched commit to `ref`, never forced. A ref that another run created or
   * moved since it was read is refused with `CatalogRefRaceError`. */
  pushRef(request: {
    readonly commit: string;
    readonly ref: string;
    readonly mode: PushMode;
  }): Promise<void>;
}
