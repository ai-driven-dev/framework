import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import { refOnHostName } from "./record/host-ref.js";

/** What a tool's settings answer about how its plugins register. */
interface ProofAnswering {
  requiresNativeProof(): boolean;
}

export const registersBySettingsFile = (settings: ProofAnswering): boolean =>
  !settings.requiresNativeProof();

/** Whether a tool's settings file enables only the refs the host itself proved. */
export const registersByProvenRefs = (settings: ProofAnswering): boolean =>
  settings.requiresNativeProof();

/** None for a marketplace the tool cannot key. */
export function declaredSettingsRefs<M extends { readonly name: string }>(
  recorded: readonly { readonly plugin: string; readonly marketplace?: string | null }[],
  marketplaces: readonly M[],
  entryKeyOf: (marketplace: M) => string | null
): string[] {
  return recorded.flatMap(({ plugin, marketplace }) => {
    const handled = marketplaces.find((m) => m.name === marketplace);
    const key = handled === undefined ? null : entryKeyOf(handled);
    return key === null ? [] : [refOnHostName(plugin, key)];
  });
}

/** The file the caller holds is left as it was. */
export function withoutMarketplaces(
  shared: Record<string, unknown>,
  settingsKey: string
): Record<string, unknown> | null {
  if (!(settingsKey in shared)) return null;
  const rest = { ...shared };
  delete rest[settingsKey];
  return rest;
}

/** The refs a catalog's alias keyed before its host name did: left behind, they name nothing. */
export function supersededSettingsRefs(
  recorded: readonly { readonly plugin: string; readonly marketplace?: string | null }[],
  hostNames: ReadonlyMap<string, string>
): string[] {
  return recorded.flatMap(({ plugin, marketplace }) => {
    const hostName = marketplace == null ? undefined : hostNames.get(marketplace);
    return marketplace == null || hostName === undefined || hostName === marketplace
      ? []
      : [refOnHostName(plugin, marketplace)];
  });
}

/** `null` when nothing changes; a superseded ref is dropped only while aidd's own `true` holds it. */
export function withEnabledPlugins(
  shared: Record<string, unknown>,
  enabledPluginsKey: string | null,
  refs: { readonly add: readonly string[]; readonly drop: readonly string[] }
): Record<string, unknown> | null {
  if (enabledPluginsKey === null) return null;
  const existing = asPlainObject(shared[enabledPluginsKey]) ?? {};
  const kept = Object.fromEntries(
    Object.entries(existing).filter(([ref, value]) => !(refs.drop.includes(ref) && value === true))
  );
  const toAdd: Record<string, boolean> = {};
  for (const ref of refs.add) if (!(ref in kept)) toAdd[ref] = true;
  if (Object.keys(toAdd).length === 0 && Object.keys(kept).length === Object.keys(existing).length)
    return null;
  return { ...shared, [enabledPluginsKey]: { ...kept, ...toAdd } };
}

/** The host's ref when it recorded one; else, for a tool enabling only proven refs, none. */
export function enabledEntryRef(
  settings: ProofAnswering,
  plugin: { readonly name: string; readonly marketplace: string },
  provenRef: string | undefined
): string | undefined {
  if (provenRef !== undefined) return provenRef;
  return registersByProvenRefs(settings)
    ? undefined
    : refOnHostName(plugin.name, plugin.marketplace);
}

/** The file the caller holds is left as it was. */
export function withoutEnabledPlugin(
  shared: Record<string, unknown>,
  enabledPluginsKey: string | null,
  entry: string
): Record<string, unknown> | null {
  if (enabledPluginsKey === null) return null;
  const { [entry]: removed, ...rest } = asPlainObject(shared[enabledPluginsKey]) ?? {};
  if (removed === undefined) return null;
  return { ...shared, [enabledPluginsKey]: rest };
}
