import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import type { PluginListLayout } from "../contract/native-registration-spec.js";
import { refOnHostName } from "../domain/record/host-ref.js";

/** One plugin a host's list names; `scope` only where the host has scopes, `version` only
 * where the row states one. */
export interface ListedPlugin {
  readonly ref: string;
  readonly enabled: boolean;
  readonly scope?: string;
  readonly version?: string;
}

/** Reads a host's `plugin list --json`; throws on a shape it does not know. */
type PluginListParser = (output: string) => readonly ListedPlugin[];

function rowsOf(value: unknown): readonly Record<string, unknown>[] {
  if (!Array.isArray(value)) throw new Error("unexpected plugin list JSON shape");
  return value.map((row) => {
    const object = asPlainObject(row);
    if (object === null) throw new Error("unexpected plugin list JSON row");
    return object;
  });
}

function textOf(value: unknown): string {
  if (typeof value !== "string" || value === "")
    throw new Error("unexpected plugin list JSON field");
  return value;
}

/** The installed version a row states, as nothing when it states none. */
function versionOf(row: Record<string, unknown>): { readonly version?: string } {
  return typeof row.version === "string" && row.version !== "" ? { version: row.version } : {};
}

/** `[{ id, scope, enabled, version }]`. */
const parseIdScopeRows: PluginListParser = (output) =>
  rowsOf(JSON.parse(output)).map((row) => ({
    ref: textOf(row.id),
    enabled: row.enabled === true,
    scope: textOf(row.scope),
    ...versionOf(row),
  }));

/** `{ installed: [{ pluginId, enabled, version }] }`. */
const parseInstalledPluginIds: PluginListParser = (output) =>
  rowsOf(asPlainObject(JSON.parse(output))?.installed).map((row) => ({
    ref: textOf(row.pluginId),
    enabled: row.enabled === true,
    ...versionOf(row),
  }));

/** `[{ name, marketplace, enabled, version }]`; a built-in plugin's empty marketplace names no ref. */
const parseNameMarketplaceRows: PluginListParser = (output) =>
  rowsOf(JSON.parse(output)).flatMap((row) =>
    row.marketplace === ""
      ? []
      : [
          {
            ref: refOnHostName(textOf(row.name), textOf(row.marketplace)),
            enabled: row.enabled === true,
            ...versionOf(row),
          },
        ]
  );

export const PLUGIN_LIST_PARSERS = {
  "id-scope-rows": parseIdScopeRows,
  "installed-plugin-ids": parseInstalledPluginIds,
  "name-marketplace-rows": parseNameMarketplaceRows,
} satisfies Record<PluginListLayout, PluginListParser>;
