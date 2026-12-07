import type { TaskDeclaration } from "../domain/declaration/task-declaration.js";

/** Where `HEAD` and the remote's head point, as git names them. */
export interface BranchHeads {
  /** `refs/heads/<name>`, `null` when `HEAD` is detached. */
  readonly head: string | null;
  /** `refs/remotes/origin/<name>`, `null` when the remote has no head. */
  readonly originHead: string | null;
}

/** In the repository's git config: follows the branch through a rename, goes when it is deleted. */
export interface BranchBindingStore {
  heads(root: string): Promise<BranchHeads>;
  /** What the declaration does not name is removed, so no stale ticket survives. */
  declare(root: string, branch: string, declaration: TaskDeclaration): Promise<void>;
}
