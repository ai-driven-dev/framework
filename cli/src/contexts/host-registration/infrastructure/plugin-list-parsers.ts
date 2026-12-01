import { readFileSync } from "node:fs";
import { join } from "node:path";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import type { PluginListLayout } from "../contract/native-registration-spec.js";
import { isRefOnHost, refOnHostName } from "../domain/record/host-ref.js";
import { resolvedPath } from "./plugin-registry/plugin-entries-by-scope-reader.js";

/** One plugin a host's list names; `scope` only where the host has scopes. */
export interface ListedPlugin {
  readonly ref: string;
  readonly enabled: boolean;
  readonly scope?: string;
  /** The project a project-scope row was installed in, where the host says. */
  readonly projectPath?: string;
  /** What the host installed, and the version its catalogue offers now: only where the list says both. */
  readonly version?: string;
  readonly catalogVersion?: string;
}

/** Reads a host's `plugin list --json`; throws on a shape it does not know. */
type PluginListParser = (output: string, manifestPath?: string) => readonly ListedPlugin[];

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
  return typeof row.version === "string" ? { version: row.version } : {};
}

/** `[{ id, scope, enabled, version, folderVersion }]`; `folderVersion` is the catalogue's own. */
const parseIdScopeRows: PluginListParser = (output) =>
  rowsOf(JSON.parse(output)).map((row) => ({
    ref: textOf(row.id),
    enabled: row.enabled === true,
    scope: textOf(row.scope),
    ...(typeof row.projectPath === "string" ? { projectPath: row.projectPath } : {}),
    ...versionOf(row),
    ...(typeof row.folderVersion === "string" ? { catalogVersion: row.folderVersion } : {}),
  }));

/** The version in the manifest of a local catalogue's plugin directory, which codex names in
 * `source.path` and never versions itself; absent when the source is no directory or its manifest
 * does not read. Limit: a marketplace sourced from git names no local directory, so its plugins are
 * never flagged. */
function catalogVersionOf(source: unknown, manifestPath: string | undefined): string | undefined {
  const { source: kind, path } = asPlainObject(source) ?? {};
  if (manifestPath === undefined || kind !== "local" || typeof path !== "string") return undefined;
  // biome-ignore lint/plugin: a manifest that cannot be read leaves the catalogue's version unknown
  try {
    const manifest = asPlainObject(JSON.parse(readFileSync(join(path, manifestPath), "utf-8")));
    return typeof manifest?.version === "string" ? manifest.version : undefined;
  } catch {
    return undefined;
  }
}

/** `{ installed: [{ pluginId, enabled, version, source }] }`; `source` is the catalogue's own copy. */
const parseInstalledPluginIds: PluginListParser = (output, manifestPath) =>
  rowsOf(asPlainObject(JSON.parse(output))?.installed).map((row) => {
    const catalogVersion = catalogVersionOf(row.source, manifestPath);
    return {
      ref: textOf(row.pluginId),
      enabled: row.enabled === true,
      ...versionOf(row),
      ...(catalogVersion === undefined ? {} : { catalogVersion }),
    };
  });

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

/** The enabled plugins the host lists from the marketplace `name`. */
export const enabledPluginsOn = (
  plugins: readonly ListedPlugin[] | undefined,
  name: string
): ListedPlugin[] | undefined => plugins?.filter((p) => p.enabled && isRefOnHost(p.ref, name));

/** The enabled refs the host lists from the marketplace `name`. */
export const enabledRefsOn = (
  plugins: readonly ListedPlugin[] | undefined,
  name: string
): string[] | undefined => enabledPluginsOn(plugins, name)?.map((p) => p.ref);

/** Whether a plugin of the marketplace `name` is installed at a scope other than the user's. */
export const usesMarketplaceBeyondUser = (
  plugins: readonly ListedPlugin[],
  name: string
): boolean => plugins.some((p) => isRefOnHost(p.ref, name) && p.scope !== "user");

/** The rows that count for the project at `projectRoot`: a row naming the project it was installed
 * in is that project's alone, resolved as the plugin registry's reader resolves it. */
async function rowsOfProject(
  plugins: readonly ListedPlugin[],
  projectRoot: string
): Promise<ListedPlugin[]> {
  const here = await resolvedPath(projectRoot);
  const own = await Promise.all(
    plugins.map(
      async ({ projectPath }) =>
        projectPath === undefined || (await resolvedPath(projectPath)) === here
    )
  );
  return plugins.filter((_, index) => own[index]);
}

/** The enabled refs whose installed copy differs from the version their catalogue offers, among
 * those at a scope `scopeArgs` names; a host with no scopes lists none, so every row counts. */
export async function refsDifferingFromCatalog(
  plugins: readonly ListedPlugin[] | undefined,
  scopeArgs: readonly string[],
  projectRoot: string
): Promise<string[] | undefined> {
  if (plugins === undefined) return undefined;
  return (await rowsOfProject(plugins, projectRoot))
    .filter(
      (plugin) =>
        plugin.enabled &&
        plugin.catalogVersion !== undefined &&
        plugin.version !== plugin.catalogVersion &&
        (plugin.scope === undefined || scopeArgs.includes(plugin.scope))
    )
    .map((plugin) => plugin.ref);
}

const PLUGIN_LIST_PARSERS = {
  "id-scope-rows": parseIdScopeRows,
  "installed-plugin-ids": parseInstalledPluginIds,
  "name-marketplace-rows": parseNameMarketplaceRows,
} satisfies Record<PluginListLayout, PluginListParser>;

/** What a host's list says, or nothing when it does not parse: like a list that could not be read. */
export function parsePluginList(
  layout: PluginListLayout,
  output: string,
  manifestPath?: string
): readonly ListedPlugin[] | undefined {
  // biome-ignore lint/plugin: a list that does not parse answers nothing, like one that could not be read
  try {
    return PLUGIN_LIST_PARSERS[layout](output, manifestPath);
  } catch {
    return undefined;
  }
}
