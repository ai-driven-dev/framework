import { PLUGIN_HOOKS_RELATIVE } from "../../../../shared/domain/plugin/canon-paths.js";
import {
  type PluginComponentFile,
  PluginDistribution,
} from "../../../../shared/domain/plugin/plugin-distribution.js";
import { parseJsonOrRefuse } from "../../../../shared/domain/reading/json-file.js";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import type { OutputFile } from "../output-file.js";
import { PLUGIN_HOOKS_DIR } from "../plugin-paths.js";
import type { TranslatedProjectHooks } from "../translate-profile.js";

/** Only the exact `hooks.json` at the hooks root is the manifest; one further down is a script. */
export function hookScripts<Placed>(
  hooks: readonly PluginComponentFile[],
  place: (relativePath: string, content: string) => Placed | null
): Placed[] {
  return hooks
    .filter((file) => file.relativePath !== PLUGIN_HOOKS_RELATIVE)
    .flatMap((file) => place(file.relativePath, file.content) ?? []);
}

export interface ProjectHooks {
  readonly manifest: string | null;
  readonly scripts: (OutputFile & { readonly source: string })[];
}

export function projectHooks(
  dist: PluginDistribution,
  location: TranslatedProjectHooks
): ProjectHooks {
  const { hooks } = dist.components;
  return {
    manifest: hooks.find((file) => file.relativePath === PLUGIN_HOOKS_RELATIVE)?.content ?? null,
    scripts: hookScripts(hooks, (relativePath, content) => ({
      source: relativePath,
      relativePath: location.format.scriptPath(dist.manifest.name, relativePath),
      content: location.hookScript(relativePath, content),
    })),
  };
}

/** Whether a path from the plugin's root is one of its hooks files. */
export function isHooksFile(relativePath: string): boolean {
  return relativePath.split("/")[0] === PLUGIN_HOOKS_DIR;
}

export function withoutHooks(dist: PluginDistribution): PluginDistribution {
  return new PluginDistribution({
    manifest: dist.manifest,
    format: dist.format,
    files: dist.files.filter((file) => !isHooksFile(file.relativePath)),
    components: { ...dist.components, hooks: [] },
  });
}

type Group = { readonly hooks?: unknown };

const isConditioned = (handler: unknown): boolean => asPlainObject(handler)?.if !== undefined;

/** The groups of one event without their conditioned handlers, a group they emptied left out. */
function keptGroups(groups: readonly Group[]): Group[] {
  return groups.flatMap((group) => {
    if (!Array.isArray(group.hooks) || !group.hooks.some(isConditioned)) return [group];
    const hooks = group.hooks.filter((handler) => !isConditioned(handler));
    return hooks.length === 0 ? [] : [{ ...group, hooks }];
  });
}

/** The hooks file without its conditioned handlers, or null when it holds none. */
function unconditioned(content: string): string | null {
  const parsed = asPlainObject(parseJsonOrRefuse(content, PLUGIN_HOOKS_RELATIVE));
  const events = asPlainObject(parsed?.hooks);
  if (parsed === null || events === null) return null;
  const groupsOf = (value: unknown): Group[] => (Array.isArray(value) ? value : []);
  const conditioned = Object.values(events).some((value) =>
    groupsOf(value).some((group) => Array.isArray(group.hooks) && group.hooks.some(isConditioned))
  );
  if (!conditioned) return null;
  const kept = Object.fromEntries(
    Object.entries(events).flatMap(([event, value]) => {
      if (!Array.isArray(value)) return [[event, value]];
      const left = keptGroups(value);
      return left.length === 0 ? [] : [[event, left]];
    })
  );
  return `${JSON.stringify({ ...parsed, hooks: kept }, null, 2)}\n`;
}

/**
 * The plugin without the hook handlers carrying an `if`, for a host that would start them on every
 * matching call: a condition narrows when a handler runs, so a host that ignores it runs it too often.
 */
export function withoutConditionedHooks(dist: PluginDistribution): PluginDistribution {
  const manifest = dist.components.hooks.find(
    (file) => file.relativePath === PLUGIN_HOOKS_RELATIVE
  );
  const content = manifest === undefined ? null : unconditioned(manifest.content);
  if (content === null) return dist;
  const swap = <F extends { relativePath: string }>(file: F) =>
    file.relativePath === PLUGIN_HOOKS_RELATIVE ? { ...file, content } : file;
  return new PluginDistribution({
    manifest: dist.manifest,
    format: dist.format,
    files: dist.files.map(swap),
    components: { ...dist.components, hooks: dist.components.hooks.map(swap) },
  });
}
