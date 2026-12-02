import {
  type BranchConfigBinding,
  needsReflog,
  nextSnapshot,
  snapshotKey,
} from "../domain/branch-binding.js";
import type { BindingSnapshotStore } from "../ports/bindings/binding-snapshot-store.js";
import type { BindingsLock } from "../ports/bindings/bindings-lock.js";
import type { BranchBindingSource } from "../ports/branch-binding-source.js";

export interface SnapshotBindingsRequest {
  readonly repositoryId: string;
  readonly root: string;
}

interface SnapshotBindingsDeps {
  readonly source: BranchBindingSource;
  readonly store: BindingSnapshotStore;
  readonly lock: BindingsLock;
  readonly now: () => Date;
}

/** Attribution reads only these snapshots, so a branch deleted or renamed later keeps its work. */
export class SnapshotBindings {
  constructor(private readonly deps: SnapshotBindingsDeps) {}

  /** One step under the bindings lock: a declaration and an ingest both take snapshots, and a config read before the lock could be older than one taken while waiting. */
  async execute({ repositoryId, root }: SnapshotBindingsRequest): Promise<number> {
    if ((await this.deps.source.bindings(root)).length === 0) return 0;
    return this.deps.lock.exclusively(async () =>
      this.append(repositoryId, root, await this.deps.source.bindings(root))
    );
  }

  private async append(
    repositoryId: string,
    root: string,
    observed: readonly BranchConfigBinding[]
  ): Promise<number> {
    const latest = await this.deps.store.latest();
    const taken = [];
    for (const binding of observed) {
      const previous = latest.get(snapshotKey(repositoryId, binding.branch));
      const created = needsReflog(previous, binding)
        ? await this.deps.source.createdAt(root, binding.branch)
        : null;
      const next = nextSnapshot({
        repositoryId,
        latest: previous,
        observed: binding,
        reflogCreatedAt: created,
        now: this.deps.now().toISOString(),
      });
      if (next !== null) taken.push(next);
    }
    if (taken.length > 0) await this.deps.store.append(taken);
    return taken.length;
  }
}
