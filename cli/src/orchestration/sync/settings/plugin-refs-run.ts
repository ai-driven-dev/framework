import type { BuiltCatalogHostName } from "../../../contexts/host-registration/contract/built-catalogs.js";
import type { MarketplaceRegistrationAnswers } from "../../../contexts/host-registration/contract/native-registration-spec.js";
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

export interface SettingsDeclarationRules {
  readonly withoutMarketplaces: (
    shared: Record<string, unknown>,
    settingsKey: string
  ) => Record<string, unknown> | null;
  readonly withEnabledPlugins: (
    shared: Record<string, unknown>,
    enabledPluginsKey: string | null,
    refs: { readonly add: readonly string[]; readonly drop: readonly string[] }
  ) => Record<string, unknown> | null;
  readonly supersededRefs: (
    recorded: readonly { plugin: string; marketplace?: string | null }[],
    hostNames: ReadonlyMap<string, string>
  ) => string[];
  readonly hostNameOf: BuiltCatalogHostName;
  readonly registersBySettingsFile: (settings: MarketplaceRegistrationAnswers) => boolean;
  readonly registersByProvenRefs: (settings: MarketplaceRegistrationAnswers) => boolean;
  readonly declaredRefs: (
    recorded: readonly { plugin: string; marketplace?: string | null }[],
    marketplaces: SyncedMarketplaces,
    entryKeyOf: (marketplace: SyncedMarketplaces[number]) => string | null
  ) => string[];
}
