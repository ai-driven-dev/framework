import type { BranchSnapshot } from "../../domain/branch-binding.js";

export interface BindingSnapshotStore {
  /** The latest snapshot of each branch, keyed by `snapshotKey`. */
  latest(): Promise<ReadonlyMap<string, BranchSnapshot>>;
  /** A branch name reused after the branch was deleted has one generation per creation, each keeping its own work. */
  history(): Promise<ReadonlyMap<string, readonly BranchSnapshot[]>>;
  /** Adds snapshots; none already taken is ever changed. */
  append(snapshots: readonly BranchSnapshot[]): Promise<void>;
}
