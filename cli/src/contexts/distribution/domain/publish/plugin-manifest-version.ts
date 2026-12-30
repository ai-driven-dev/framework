import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";

function stringField(manifest: string | undefined, key: string): string | undefined {
  const json = tryParseJson(manifest ?? null);
  const value = json.ok ? asPlainObject(json.value)?.[key] : undefined;
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** The version a plugin manifest declares; none when there is no manifest or it declares none. */
export function pluginVersionOf(manifest: string | undefined): string | undefined {
  return stringField(manifest, "version");
}

/** The description a plugin manifest gives; none when there is no manifest or it gives none. */
export function pluginDescriptionOf(manifest: string | undefined): string | undefined {
  return stringField(manifest, "description");
}
