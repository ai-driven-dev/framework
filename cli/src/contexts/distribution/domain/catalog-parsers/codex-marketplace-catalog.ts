/**
 * Codex-native marketplace catalog parser: pure, no I/O. An entry's `source` is an object
 * `{ source: "local", path }`; any other source names nothing a built tree holds.
 */
import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import { InvalidPluginManifestError } from "../../../../shared/domain/shared.error.js";
import type { PluginCatalog, PluginCatalogEntry } from "../../contract/catalog.js";

const nonEmpty = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

function parseEntry(raw: unknown, index: number): PluginCatalogEntry {
  const obj = asPlainObject(raw);
  if (obj === null) {
    throw new InvalidPluginManifestError(`codex-catalog: plugins[${index}] must be an object`);
  }
  const name = nonEmpty(obj.name);
  if (name === undefined) {
    throw new InvalidPluginManifestError(
      `codex-catalog: plugins[${index}].name must be a non-empty string`
    );
  }
  const source = asPlainObject(obj.source);
  const path = source?.source === "local" ? nonEmpty(source.path) : undefined;
  if (path === undefined) {
    throw new InvalidPluginManifestError(
      `codex-catalog: plugins[${index}].source must be { source: "local", path }`
    );
  }
  return { name, source: { kind: "local", path }, recommended: false, strict: false };
}

export function parseCodexMarketplaceCatalog(rawJson: string): PluginCatalog {
  const json = tryParseJson(rawJson);
  if (!json.ok) {
    throw new InvalidPluginManifestError("codex-catalog: marketplace.json is not valid JSON");
  }
  const obj = asPlainObject(json.value);
  if (obj === null) {
    throw new InvalidPluginManifestError("codex-catalog: marketplace.json must be a JSON object");
  }
  if (!Array.isArray(obj.plugins)) {
    throw new InvalidPluginManifestError('codex-catalog: "plugins" must be an array');
  }
  const catalog: PluginCatalog = { plugins: obj.plugins.map(parseEntry) };
  const name = nonEmpty(obj.name);
  if (name !== undefined) catalog.name = name;
  return catalog;
}
