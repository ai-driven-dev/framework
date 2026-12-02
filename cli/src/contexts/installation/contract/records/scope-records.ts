import type { ToolId } from "../../../../shared/domain/tool.js";

/** Limit: a pass-through rewrite keeps a hand-edited record's unknown keys; none seen. */
export type ToolRecord = Readonly<Record<string, unknown>>;

/** Each tool's record in one scope. A tool without one is absent. */
export type ToolRecords = Map<ToolId, ToolRecord>;

/** Installation rewrites them in step with the manifest, never reading their format. */
export interface ScopeRecords {
  loadRecords(): Promise<ToolRecords>;
  saveRecords(records: ToolRecords): Promise<void>;
}
