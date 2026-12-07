import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";

/** The version a plugin manifest declares; none when there is no manifest or it declares none. */
export function pluginVersionOf(manifestText: string | undefined): string | undefined {
  const json = tryParseJson(manifestText ?? null);
  const version = json.ok ? asPlainObject(json.value)?.version : undefined;
  return typeof version === "string" && version !== "" ? version : undefined;
}
