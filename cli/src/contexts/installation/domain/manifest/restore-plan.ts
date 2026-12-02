import type { DriftVerdict } from "../drift.js";

type RestoreReason = "deleted" | "modified";

export interface RecordedVerdict {
  readonly relativePath: string;
  readonly verdict: DriftVerdict;
}

export interface RestoreStep {
  readonly kind: "rewrite" | "unrestorable";
  readonly relativePath: string;
  readonly reason: RestoreReason;
}

/** A file the distribution no longer provides has nothing to restore from, so it is only reported; asking the user is the caller's concern. */
export function planRestore(
  recorded: readonly RecordedVerdict[],
  distributed: ReadonlySet<string>
): RestoreStep[] {
  const steps: RestoreStep[] = [];
  for (const { relativePath, verdict } of recorded) {
    if (verdict === "ok") continue;
    const reason: RestoreReason = verdict === "missing" ? "deleted" : "modified";
    steps.push({
      kind: distributed.has(relativePath) ? "rewrite" : "unrestorable",
      relativePath,
      reason,
    });
  }
  return steps;
}
