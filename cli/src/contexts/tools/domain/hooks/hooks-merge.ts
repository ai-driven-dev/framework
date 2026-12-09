/** Pure text in, text out; the caller reads and writes. */

import { invalidJsonReason } from "../../../../shared/domain/describe-error.js";
import type { ShippedHooks } from "../../../../shared/domain/materialization/build-contract.js";
import { genericFlatHooksScriptPath } from "../../../../shared/domain/materialization/flat-paths.js";
import {
  escapeRegExp,
  rewritePluginRootInJson,
} from "../../../../shared/domain/materialization/plugin-root-path-rewrite.js";
import { tryParseJson } from "../../../../shared/domain/reading/json-file.js";
import { JsonParseError } from "../../../../shared/domain/shared.error.js";
import { type HookEventMap, PLUGIN_HOOKS_SOURCE } from "../formats/hooks/descriptor.js";
import { type Entry, type HooksFileFormat, shapeEntries } from "./hooks-entry-shape.js";
import { holdsKeyBesides } from "./hooks-file-keys.js";
import { routeEvents } from "./hooks-route.js";
import { unmappedEventWarning } from "./hooks-warnings.js";
import type { PluginHooksShape } from "./plugin-hooks-shape.js";

/** What the engine reads of a descriptor: the file's form and the events the tool fires. */
export interface HooksMergeTarget {
  readonly file: HooksFileFormat;
  readonly eventMap?: HookEventMap | undefined;
  /** Each plugin's scripts land in a folder of its own under this one. */
  readonly scriptsDir: string;
  /** Any other variable is a person's own, never the plugin's. */
  readonly rootToken?: string | undefined;
}

/** The folder a plugin ships its hook scripts under, as a path prefix. */
export const SCRIPTS = `${PLUGIN_HOOKS_SOURCE.scriptDir}/`;

type HooksFile = Record<string, unknown> & { hooks?: Record<string, Entry[]> };

/** The person's file as it was read, or refused by name when it does not parse. */
export function readableHooksFile(existing: string | null, path: string): string | null {
  const parsed = tryParseJson(existing);
  if (existing !== null && !parsed.ok) {
    throw new JsonParseError(path, invalidJsonReason(parsed.error));
  }
  return existing;
}

/** No other plugin's or person's entry names it, so it finds the plugin's own entries again. */
export function pluginScriptDir(scriptsDir: string, plugin: string): string {
  return `${scriptsDir}${plugin}/`;
}

/** Where a script the plugin ships under `hooks/` lands, given its path in the plugin. */
export function pluginScriptPath(scriptsDir: string, plugin: string, pluginPath: string): string {
  const rest = pluginPath.startsWith(SCRIPTS) ? pluginPath.slice(SCRIPTS.length) : pluginPath;
  return genericFlatHooksScriptPath(scriptsDir, plugin, rest);
}

export function mergeHooks(
  existing: string | null,
  shipped: ShippedHooks,
  target: HooksMergeTarget
): { content: string; warnings: readonly string[] } {
  const file = stripPlugin(parseFile(existing), shipped.plugin, target);
  const hooks = file.hooks ?? {};
  const { routed, skipped } = routeEvents(
    Object.entries(rewriteRoot(shipped, target.scriptsDir).hooks ?? {}),
    target.eventMap,
    (groups) => shapeEntries(groups, target.file)
  );
  for (const [toolEvent, entries] of routed) {
    hooks[toolEvent] = [...(hooks[toolEvent] ?? []), ...entries];
  }
  const warnings = skipped.map(unmappedEventWarning);
  return { content: serialize(file, hooks, target.file), warnings };
}

/** Takes one plugin's entries out of the tool's file, leaving every other entry as it was. */
export function unmergeHooks(existing: string, plugin: string, target: HooksMergeTarget): string {
  const file = stripPlugin(parseFile(existing), plugin, target);
  return serialize(file, file.hooks ?? {}, target.file);
}

export function pluginEntries(
  content: string,
  plugin: string,
  target: HooksMergeTarget
): readonly { event: string; entry: Entry & { command: string } }[] {
  return Object.entries(parseFile(content).hooks ?? {}).flatMap(([event, entries]) =>
    entries
      .flatMap((entry) => (Array.isArray(entry.hooks) ? (entry.hooks as Entry[]) : [entry]))
      .filter((item): item is Entry & { command: string } =>
        runsPluginScript(String(item.command), plugin, target)
      )
      .map((entry) => ({ event, entry }))
  );
}

/** Whether the file holds no entry and no key of the person's, so removing it loses nothing. */
export function isHooksFileEmpty(content: string, target: HooksMergeTarget): boolean {
  const none = Object.keys(parseFile(content).hooks ?? {}).length === 0;
  return none && !holdsKeyBesides(content, ["hooks", ...Object.keys(target.file.wrapper)]);
}

function parseFile(content: string | null): HooksFile {
  return content === null ? {} : (JSON.parse(content) as HooksFile);
}

/** A file left with no entry carries no `hooks` key at all, as Copilot's own files do. */
function serialize(file: HooksFile, hooks: Record<string, Entry[]>, format: HooksFileFormat) {
  const { hooks: _none, ...rest } = { ...format.wrapper, ...file };
  const out = Object.keys(hooks).length === 0 ? rest : { ...format.wrapper, ...file, hooks };
  return `${JSON.stringify(out, null, 2)}\n`;
}

function rewriteRoot(
  { json, plugin, locate = (pluginPath) => pluginPath }: ShippedHooks,
  scriptsDir: string
): PluginHooksShape {
  return rewritePluginRootInJson(JSON.parse(json), (suffix) =>
    suffix.startsWith(SCRIPTS)
      ? `./${pluginScriptPath(scriptsDir, plugin, suffix)}`
      : locate(suffix)
  ) as PluginHooksShape;
}

function runsPluginScript(
  command: string,
  plugin: string,
  { scriptsDir, rootToken }: HooksMergeTarget
): boolean {
  const dir = escapeRegExp(pluginScriptDir(scriptsDir, plugin));
  const prefix = rootToken === undefined ? "\\./" : `\\./|${escapeRegExp(rootToken)}/`;
  return new RegExp(`(?:^|[\\s"'])(?:${prefix})?${dir}`).test(command);
}

/** An event or matcher group left with none of its own is dropped; one never having any stays. */
function stripPlugin(file: HooksFile, plugin: string, target: HooksMergeTarget): HooksFile {
  const ours = (item: Entry) => runsPluginScript(String(item.command), plugin, target);
  const hooks: Record<string, Entry[]> = {};
  for (const [event, entries] of Object.entries(file.hooks ?? {})) {
    const kept = entries.flatMap((entry) => withoutOurs(entry, ours));
    if (kept.length > 0) hooks[event] = kept;
  }
  return { ...file, hooks };
}

/** The entry left once the plugin's items are out of it: none, itself, or itself trimmed. */
function withoutOurs(entry: Entry, ours: (item: Entry) => boolean): Entry[] {
  if (!Array.isArray(entry.hooks)) return ours(entry) ? [] : [entry];
  const items = (entry.hooks as Entry[]).filter((item) => !ours(item));
  if (items.length === entry.hooks.length) return [entry];
  return items.length === 0 ? [] : [{ ...entry, hooks: items }];
}
