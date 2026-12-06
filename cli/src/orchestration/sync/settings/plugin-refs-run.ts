import type { SyncContext } from "../../../contexts/installation/application/sync/load-sync-context.use-case.js";

export type SyncedManifest = SyncContext["manifest"];
type SyncedRecord = NonNullable<ReturnType<SyncContext["records"]["get"]>>;
export type SyncedMarketplaces = SyncContext["marketplaces"];

export interface RefRules {
  readonly claimedRefs: (record: SyncedRecord) => readonly string[];
  readonly refsOnHosts: (
    record: SyncedRecord,
    claimedRefs: readonly string[],
    hostNames: Iterable<string>
  ) => string[];
}
