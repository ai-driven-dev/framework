import { InputRequiredError } from "../../../../shared/domain/shared.error.js";

/** Keep or restore one drifted file: whoever owns the conversation with the person answers. */
export interface ConflictResolver {
  resolveConflict(
    relativePath: string,
    reason: "deleted" | "modified"
  ): Promise<"keep" | "overwrite">;
}

export interface DriftDescriptor {
  relativePath: string;
  reason: "deleted" | "modified";
}

/** `unrestorable` entries stay tracked as drifted, but the distribution has nothing to restore. */
export interface DriftCollection<TDrift extends DriftDescriptor> {
  drift: TDrift[];
  unrestorable: DriftDescriptor[];
}

/** The skeleton never branches on which leaf it is running. */
export interface RestoreDriftLeaf<TDrift extends DriftDescriptor, TResult> {
  collectDrift(): Promise<DriftCollection<TDrift>>;
  restore(entry: TDrift): Promise<void>;
  buildResult(restored: string[], kept: string[], unrestorable: string[]): TResult;
}

/** Both restore flows inject their own leaf rather than duplicating the loop. */
export class RestoreDriftEntries {
  constructor(private readonly conflicts: ConflictResolver) {}

  async execute<TDrift extends DriftDescriptor, TResult>(
    leaf: RestoreDriftLeaf<TDrift, TResult>,
    { force, interactive }: { force: boolean; interactive: boolean }
  ): Promise<TResult | null> {
    const { drift, unrestorable } = await leaf.collectDrift();
    if (drift.length === 0 && unrestorable.length === 0) return null;

    const restored: string[] = [];
    const kept: string[] = [];

    for (const entry of drift) {
      if (await this.keeps(entry, { force, interactive })) {
        kept.push(entry.relativePath);
        continue;
      }
      await leaf.restore(entry);
      restored.push(entry.relativePath);
    }

    return leaf.buildResult(
      restored,
      kept,
      unrestorable.map((entry) => entry.relativePath)
    );
  }

  /** Throws InputRequiredError when a modified file meets a non-interactive run without force. */
  private async keeps(
    { relativePath, reason }: DriftDescriptor,
    { force, interactive }: { force: boolean; interactive: boolean }
  ): Promise<boolean> {
    if (reason !== "modified" || force) return false;
    if (!interactive) {
      throw new InputRequiredError(
        `Use --force to overwrite modified files in non-interactive mode.`
      );
    }
    return (await this.conflicts.resolveConflict(relativePath, reason)) === "keep";
  }
}
