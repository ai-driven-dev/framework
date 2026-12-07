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

/** `null` when there is nothing to add; the file the caller holds is left as it was. */
export function withEnabledPlugins(
  shared: Record<string, unknown>,
  enabledPluginsKey: string | null,
  refs: readonly string[]
): Record<string, unknown> | null {
  if (enabledPluginsKey === null) return null;
  const existing = asPlainObject(shared[enabledPluginsKey]) ?? {};
  const toAdd: Record<string, boolean> = {};
  for (const ref of refs) if (!(ref in existing)) toAdd[ref] = true;
  if (Object.keys(toAdd).length === 0) return null;
  return { ...shared, [enabledPluginsKey]: { ...existing, ...toAdd } };
}

/** A tool that enables only proven refs gets the host's ref or none; others get the key. */
export function enabledEntryRef(
  settings: ProofAnswering,
  plugin: { readonly name: string; readonly marketplace: string },
  provenRef: string | undefined
): string | undefined {
  return registersByProvenRefs(settings)
    ? provenRef
    : refOnHostName(plugin.name, plugin.marketplace);
}

/** An emptied key goes too; the file the caller holds is left as it was. */
export function withoutEnabledPlugin(
  shared: Record<string, unknown>,
  enabledPluginsKey: string | null,
  entry: string
): Record<string, unknown> | null {
  if (enabledPluginsKey === null) return null;
  const { [entry]: removed, ...rest } = asPlainObject(shared[enabledPluginsKey]) ?? {};
  if (removed === undefined) return null;
  if (Object.keys(rest).length > 0) return { ...shared, [enabledPluginsKey]: rest };
  const { [enabledPluginsKey]: _emptied, ...others } = shared;
  return others;
}
