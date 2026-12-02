import type { ToolId } from "../../../../shared/domain/tool.js";

/** Opaque here: installation reads, checks and reorders nothing. Limit: a hand-edited record keeps what the host's rewrites pass through; `validProvenance` guards every host read, `withoutMarketplace` drops entry-level unknown keys and invalid provenance, `afterActivation` and `mergeCatalogueClaims` drop all of it, `withoutRef` keeps them. No record has been seen to hold either. */
export type ToolRecord = Readonly<Record<string, unknown>>;

/** Each tool's record in one scope. A tool without one is absent. */
export type ToolRecords = Map<ToolId, ToolRecord>;

/** Installation rewrites them in step with the manifest and never reads their format; saving none removes what was kept. */
export interface ScopeRecords {
  loadRecords(): Promise<ToolRecords>;
  saveRecords(records: ToolRecords): Promise<void>;
}
