import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import { InvalidPluginManifestError } from "../../../../shared/domain/shared.error.js";

export interface HostedPlugin {
  readonly name: string;
  /** Where the plugin sits in the catalog directory, as the catalog writes it. */
  readonly dir: string;
}

export interface HostedCatalog {
  readonly name: string | undefined;
  readonly plugins: readonly HostedPlugin[];
}

const nonEmpty = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/** The directory a plugin entry names, however its tool writes it: a relative path, a typed
 * local source, or a bare name under the catalog's plugin root. A plugin read from anywhere
 * else has no directory in the catalog to check. */
function directoryOf(source: unknown, pluginRoot: string | undefined): string | undefined {
  const typed = nonEmpty(asPlainObject(source)?.path);
  const bare = nonEmpty(source);
  if (bare !== undefined && pluginRoot !== undefined) return `${pluginRoot}/${bare}`;
  return typed ?? bare;
}

function pluginOf(raw: unknown, pluginRoot: string | undefined, index: number): HostedPlugin {
  const entry = asPlainObject(raw);
  const name = nonEmpty(entry?.name);
  const dir = directoryOf(entry?.source, pluginRoot);
  if (name === undefined || dir === undefined) {
    throw new InvalidPluginManifestError(`plugins[${index}] has no name or no local directory`);
  }
  return { name, dir };
}

export function readHostedCatalog(text: string): HostedCatalog {
  const json = tryParseJson(text);
  const root = json.ok ? asPlainObject(json.value) : null;
  if (root === null || !Array.isArray(root.plugins)) {
    throw new InvalidPluginManifestError("the catalog is not a JSON object with a plugin list");
  }
  const pluginRoot = nonEmpty(asPlainObject(root.metadata)?.pluginRoot);
  return {
    name: nonEmpty(root.name),
    plugins: root.plugins.map((raw, index) => pluginOf(raw, pluginRoot, index)),
  };
}

/** The version a plugin manifest declares; none when there is no manifest or it declares none. */
export function pluginVersionOf(manifestText: string | undefined): string | undefined {
  const json = tryParseJson(manifestText ?? null);
  return json.ok ? nonEmpty(asPlainObject(json.value)?.version) : undefined;
}
