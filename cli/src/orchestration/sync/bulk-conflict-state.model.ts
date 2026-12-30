type BulkDecision = "overwrite-all" | "skip-all";

/** One per update run, shared by every per-tool call, so "overwrite all" / "skip all" persists. */
export class BulkConflictState {
  private decision: BulkDecision | null = null;

  get(): BulkDecision | null {
    return this.decision;
  }

  record(choice: BulkDecision): void {
    this.decision = choice;
  }
}
