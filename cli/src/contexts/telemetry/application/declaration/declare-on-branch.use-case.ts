import { branchHeadOf } from "../../domain/declaration/branch-role.js";
import type { TaskDeclaration } from "../../domain/declaration/task-declaration.js";
import type { BranchBindingStore } from "../../ports/branch-binding-store.js";
import type { SnapshotBindings } from "../snapshot-bindings.use-case.js";

export interface DeclareOnBranchRequest {
  readonly repositoryId: string;
  readonly root: string;
  readonly declaration: TaskDeclaration;
}

export type DeclareOnBranchResult =
  | { readonly status: "bound"; readonly branch: string }
  | {
      readonly status: "untouched";
      readonly reason: "default-branch" | "detached";
      readonly branch: string | null;
    };

/** Snapshots at once, while the reflog still tells the creation time; skips the default branch. */
export class DeclareOnBranch {
  constructor(
    private readonly store: BranchBindingStore,
    private readonly snapshots: SnapshotBindings
  ) {}

  async execute({
    repositoryId,
    root,
    declaration,
  }: DeclareOnBranchRequest): Promise<DeclareOnBranchResult> {
    const heads = await this.store.heads(root);
    const { role, branch } = branchHeadOf(heads.head, heads.originHead);
    if (role !== "working") {
      return {
        status: "untouched",
        reason: role === "detached" ? "detached" : "default-branch",
        branch,
      };
    }
    await this.store.declare(root, branch, declaration);
    await this.snapshots.execute({ repositoryId, root });
    return { status: "bound", branch };
  }
}
