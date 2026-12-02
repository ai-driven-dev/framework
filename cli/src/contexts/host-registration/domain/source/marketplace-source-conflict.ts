import type { HostMarketplaceRegistryReading } from "../reading/marketplace-registry-reading.js";

/** `version` is deliberately absent: identity is the declared name plus the plugin set. */
export interface MarketplaceCatalogIdentity {
  readonly name: string;
  readonly pluginNames: readonly string[];
}

/** The case `claude plugin marketplace add` silently overwrites (exit 0, no prompt); a version or migration drift is decided elsewhere, from path segments. */
export interface MarketplaceSourceConflict {
  readonly name: string;
  /** What the host's registry currently resolves this name to. */
  readonly registeredSource: string;
  /** What this project is about to ask the host to register it as instead. */
  readonly requestedSource: string;
  readonly registeredIdentity: MarketplaceCatalogIdentity;
  readonly requestedIdentity: MarketplaceCatalogIdentity;
  /** The file the reading came from, so the message names something a person can open. */
  readonly location: string;
}

/** An unanswering registry or an unreadable registered catalog is unknown, not a conflict: a dead entry is what a re-add repairs. The same identity reached by two resolved paths is one catalog, else every second `aidd sync` would be refused. */
export function marketplaceSourceConflict(
  reading: HostMarketplaceRegistryReading,
  expectedName: string,
  request: {
    readonly requestedSource: string;
    readonly registeredIdentity: MarketplaceCatalogIdentity | undefined;
    readonly requestedIdentity: MarketplaceCatalogIdentity;
  }
): MarketplaceSourceConflict | undefined {
  const { requestedSource, registeredIdentity, requestedIdentity } = request;
  if (reading.entries === undefined) return undefined;
  const registeredSource = reading.entries.get(expectedName);
  if (registeredSource === undefined) return undefined;
  if (registeredIdentity === undefined) return undefined;
  if (sameCatalog(registeredIdentity, requestedIdentity)) return undefined;
  return {
    name: expectedName,
    registeredSource,
    requestedSource,
    registeredIdentity,
    requestedIdentity,
    location: reading.location,
  };
}

/** Whether a registration may go on: proceed, or refuse with the conflict that stops it. */
export type ConflictVerdict =
  | { readonly outcome: "proceed" }
  | {
      readonly outcome: "refuse";
      readonly reason: "different-catalog";
      readonly conflict: MarketplaceSourceConflict;
    };

/** A different catalog under the registered name is refused, whatever its plugins. */
export function judgeConflict(conflict: MarketplaceSourceConflict | undefined): ConflictVerdict {
  return conflict === undefined
    ? { outcome: "proceed" }
    : { outcome: "refuse", reason: "different-catalog", conflict };
}

/** A version bump under the same name and plugins is the host following a newer build, so the version is left out. */
function sameCatalog(a: MarketplaceCatalogIdentity, b: MarketplaceCatalogIdentity): boolean {
  return a.name === b.name && samePluginNames(a.pluginNames, b.pluginNames);
}

/** Order-independent: what a catalog declares is a set of plugins, not a sequence. */
function samePluginNames(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((name, index) => name === sortedB[index]);
}

/** Two conflicting identities may differ in the declared name alone, so an empty diff is legitimate. */
export function pluginSetDifference(
  registered: MarketplaceCatalogIdentity,
  requested: MarketplaceCatalogIdentity
): { readonly added: readonly string[]; readonly removed: readonly string[] } {
  const registeredNames = new Set(registered.pluginNames);
  const requestedNames = new Set(requested.pluginNames);
  return {
    added: requested.pluginNames.filter((name) => !registeredNames.has(name)),
    removed: registered.pluginNames.filter((name) => !requestedNames.has(name)),
  };
}

export function describePluginDiff(diff: {
  readonly added: readonly string[];
  readonly removed: readonly string[];
}): string {
  const parts: string[] = [];
  if (diff.added.length > 0) parts.push(`+${diff.added.join(", ")}`);
  if (diff.removed.length > 0) parts.push(`-${diff.removed.join(", ")}`);
  return parts.length > 0 ? `differ (${parts.join(", ")})` : "match, but the declared name differs";
}
