import { InputRequiredError } from "../../shared/domain/shared.error.js";
import type { Prompter } from "../ports/prompter.js";
import type { BulkConflictState } from "./bulk-conflict-state.model.js";

export interface ResolveUpdateDecisionRequest {
  relativePath: string;
  userForce: boolean;
  interactive: boolean;
  bulkState: BulkConflictState;
}

/** Throws `InputRequiredError` for a non-interactive run without `--force`; consulted only for a modified file. */
export class ResolveUpdateDecision {
  constructor(private readonly prompter: Prompter) {}

  async execute(options: ResolveUpdateDecisionRequest): Promise<boolean> {
    const { relativePath, userForce, interactive, bulkState } = options;
    if (!userForce && !interactive) {
      throw new InputRequiredError(
        `Use --force to overwrite modified files in non-interactive mode.`
      );
    }
    if (userForce) return true;
    return this.resolveInteractive(relativePath, bulkState);
  }

  private async resolveInteractive(
    relativePath: string,
    bulkState: BulkConflictState
  ): Promise<boolean> {
    const existing = bulkState.get();
    if (existing === "overwrite-all") return true;
    if (existing === "skip-all") return false;
    const decision = await this.prompter.resolveConflictBulk(relativePath, "modified");
    if (decision === "overwrite-all" || decision === "skip-all") {
      bulkState.record(decision);
    }
    return decision === "overwrite" || decision === "overwrite-all";
  }
}
