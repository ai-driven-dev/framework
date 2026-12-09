import { PLUGIN_HOOKS_RELATIVE } from "../../../../shared/domain/plugin/canon-paths.js";
import {
  type PluginComponentFile,
  PluginDistribution,
} from "../../../../shared/domain/plugin/plugin-distribution.js";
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
