import { asPlainObject } from "../reading/plain-object.js";

// Written as a split literal to avoid biome's noTemplateCurlyInString warning.
export const SOURCE_PLUGIN_ROOT_TOKEN = "$" + "{CLAUDE_PLUGIN_ROOT}";
const SOURCE_ROOT_PREFIX = `${SOURCE_PLUGIN_ROOT_TOKEN}/`;
const DEFAULT_RELATIVE_PREFIX = "./";

/** String values only, never keys: a key carrying the same prefix is left untouched. */
export function rewritePluginRootInJson(
  parsed: unknown,
  substitute?: (suffix: string) => string
): unknown {
  if (typeof parsed === "string") return rewriteStringValue(parsed, substitute);
  if (Array.isArray(parsed)) return parsed.map((item) => rewritePluginRootInJson(item, substitute));
  const object = asPlainObject(parsed);
  if (object !== null) return rewriteObject(object, substitute);
  return parsed;
}

function rewriteStringValue(value: string, substitute?: (suffix: string) => string): string {
  if (!substitute) return value.replaceAll(SOURCE_ROOT_PREFIX, DEFAULT_RELATIVE_PREFIX);
  return value.split(SOURCE_ROOT_PREFIX).reduce((acc, segment) => {
    const { suffix, rest } = splitSuffix(segment);
    return acc + substitute(suffix) + rest;
  });
}

function splitSuffix(segment: string): { suffix: string; rest: string } {
  const end = segment.search(/[\s"'<>]/);
  return end === -1
    ? { suffix: segment, rest: "" }
    : { suffix: segment.slice(0, end), rest: segment.slice(end) };
}

function rewriteObject(
  obj: Record<string, unknown>,
  substitute?: (suffix: string) => string
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    result[key] = rewritePluginRootInJson(value, substitute);
  }
  return result;
}

/** A file straight under the root names none: it is not shipped, and no plugin names one. */
export function pluginRootFolders(content: string): string[] {
  const folders = new Set<string>();
  for (const segment of content.split(SOURCE_ROOT_PREFIX).slice(1)) {
    const { suffix } = splitSuffix(segment);
    const slash = suffix.indexOf("/");
    if (slash > 0) folders.add(suffix.slice(0, slash));
  }
  return [...folders];
}

export function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Only the literal `${CLAUDE_PLUGIN_ROOT}` is rewritten; any other `${...}` is left untouched. */
export function rewritePluginRootToken(content: string, targetToken: string): string {
  return content.replaceAll(SOURCE_PLUGIN_ROOT_TOKEN, targetToken);
}
