import type { PluginSource } from "../../../shared/domain/plugin/source.js";

/** A hook script as the tool runs it, given its path in the plugin and its shipped content. */
export type HookScript = (pluginPath: string, content: string) => string;

/** One entry a plugin contributed to a project hooks file, as that file holds it. */
export type ProjectHookEntry = { command: string; [key: string]: unknown };

export interface ProjectHooksFormat {
  merge(
    existingJson: string | null,
    pluginHooksJson: string,
    pluginName: string
  ): { content: string; warnings: readonly string[] };
  unmerge(existingJson: string, pluginName: string): string;
  /** The entries this plugin contributed, each under the event the file holds it in. */
  contributedEntries(
    content: string,
    pluginName: string
  ): readonly { event: string; entry: ProjectHookEntry }[];
  /** Whether the file holds no entry at all, so removing it loses nothing. */
  isEmpty(content: string): boolean;
  /** Where a hook script lands in the project, given its path relative to the plugin root. */
  scriptPath(pluginName: string, hooksRelativePath: string): string;
  /** The directory holding one plugin's copied scripts, which nothing else writes to. */
  scriptDir(pluginName: string): string;
}

/** The directory a tool keeps its own commands in, from the project root and under it. */
export interface SignalDirectory {
  readonly absolute: string;
  readonly relative: string;
}

/** Where a tool takes a plugin's hooks inside the project, and how it names itself in a refusal. */
export interface ProjectHooksLocation {
  relativePath: string;
  format: ProjectHooksFormat;
  toolName: string;
  hookScript: HookScript;
}

/** For hosts loading these from the user's directory, not a plugin: OpenCode, Kilo, Codex. */
export interface GlobalFiles {
  /** The user configuration directory the files land in, given a homedir. */
  readonly dir: (homedir: string) => string;
  /** `null` when the built file is not this plugin's or is not installed machine-wide. */
  readonly map: (builtPath: string, plugin: GlobalPlugin) => string | null;
}

/** A flat build prefixes an agent with its plugin, so `aidd-dev` and `aidd-dev-tools` need more. */
export interface GlobalPlugin {
  readonly name: string;
  readonly agents: ReadonlySet<string>;
}

/** `marketplace` registers a reference in the tool's native config, writing no plugin files. */
export type PluginTranslationMode = "marketplace" | "built-tree";

/** A marketplace as a tool's settings file keys it: its name and where it comes from. */
export interface MarketplaceSettingsInput {
  name: string;
  source: PluginSource;
}
