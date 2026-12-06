import type { InstallationFile } from "../../../shared/domain/installation-file.js";
import type { ToolBuildContract } from "../../../shared/domain/materialization/build-contract.js";
import type { FlatArtifactLayout } from "../../../shared/domain/materialization/flat-paths.js";
import type { LinkSyntax } from "../../../shared/domain/materialization/link-syntax.js";
import type { ConfigAsset } from "../../../shared/domain/reading/config-asset.js";
import type { AiToolId, IdeToolId } from "../../../shared/domain/tool.js";
import type { ConfigRef } from "./config-refs.js";
import type { GlobalFiles, ProjectHooksLocation, SignalDirectory } from "./tool-vocabulary.js";

/** How a tool takes plugins, asked and never read: each answer is a method. */
export interface PluginDelivery {
  /** Whether a plugin installed fresh lands at user scope, the only scope this tool takes. */
  requiresUserScope(): boolean;
  /** Whether an install copies the built tree verbatim: a flat tool, or native at user scope. */
  materializesFromBuiltTree(): boolean;
  /** Whether a machine-scope install writes the plugin's files itself. */
  copiesFilesGlobally(): boolean;
  /** Where a machine-scope install puts a plugin's files under `homedir`, or null for none. */
  userPluginsBaseDir(homedir: string): string | null;
  /** What a machine-scope install copies into the user's configuration directory, or null. */
  globalFiles(): GlobalFiles | null;
  hooksAcceptance(): HooksAcceptance;
  /** Whether its hooks merge into the project's own hooks file, not the plugin's directory. */
  deliversHooksToProject(): boolean;
}

/** Output layout: a marketplace dist versus a flat workspace inject. */
export const FRAMEWORK_BUILD_MODES = ["marketplace", "flat"] as const;
export type FrameworkBuildMode = (typeof FRAMEWORK_BUILD_MODES)[number];

/** Whether a delivered hook runs on this tool, and why not when it does not. */
export type HooksAcceptance = { accepts: true } | { accepts: false; reason: string };

/** Flat skills go under `skills/<plugin>/`, or `skills/<plugin>-<skill>/` for a shallow scan. */
export type FlatSkillLayout = FlatArtifactLayout["skills"];

/** The sections a flat plugin's files are installed under. */
export type FlatInstallSection = "commands" | "agents" | "rules" | "skills";

/** Each part is `null` or `"nested"` when the mode has none. */
export interface FlatLayout {
  skillLayout: FlatSkillLayout;
  namespacePrefix: string;
  rules: FlatArtifactLayout["rules"];
}

export interface RulesIndexAnswers {
  readonly relativePath: string;
  /** The glob naming a plugin's rules when `paths` hold any of them, none to list otherwise. */
  globIn(plugin: string, paths: Iterable<string>): string | null;
  /** The glob naming a plugin's rules, whether or not any is placed. */
  globOf(plugin: string): string | null;
  /** The file with `glob` listed beside what a person wrote there. */
  withGlob(existing: string | null, glob: string): string;
  /** The file without `glob`; the file itself when it is not listed. */
  withoutGlob(existing: string, glob: string): string;
}

/** A tool that installs a plugin through its own plugin CLI, as an outside caller asks it. */
export interface NativePluginAnswers extends PluginDelivery {
  readonly kind: "native";
  /** The directory a plugin's files land in. */
  pluginOutputDir(pluginName: string): string;
  /** The manifest file relative to that directory, or null when the tool takes none. */
  manifestPath(): string | null;
  /** The variable a hook or mcp manifest names the plugin root by. */
  rootToken(): string;
  /** What a person must still do before a delivered hook runs, or null. */
  trustNotice(): string | null;
  mcpFile(): { accepts: boolean; relativePath: string };
  hooksFilePath(): string;
  hookScript(pluginPath: string, content: string): string;
}

/** A tool whose plugins are injected into the project tree, as an outside caller asks it. */
export interface FlatPluginAnswers extends PluginDelivery {
  readonly kind: "flat";
  flatLayout(): FlatLayout;
  hookScript(pluginPath: string, content: string): string;
}

/** A tool that takes no plugin. */
export interface UnsupportedPluginAnswers extends PluginDelivery {
  readonly kind: "unsupported";
}

export type PluginAnswers = NativePluginAnswers | FlatPluginAnswers | UnsupportedPluginAnswers;

/** A markdown section (commands, agents, rules) a tool declares. */
export interface MarkdownSectionAnswers {
  /** Where a built file lands, or null when the tool takes none by that name. */
  buildInstallPath(fileName: string): string | null;
  convertFrontmatter(fm: Record<string, unknown>, fileName: string): Record<string, unknown>;
  /** The tool's own writer for a document, when it keeps its header in a form of its own. */
  readonly serialize?: (fm: Record<string, unknown>, body: string) => string;
}

/** What merging a plugin's mcp servers into a tool's shared file produced. */
export interface McpPluginMerge {
  mergedContent: string;
  contributedEntries: ReadonlyMap<string, string>;
  collisions: ReadonlyArray<string>;
  editedPreviousEntries: ReadonlyArray<string>;
}

export interface ConfigFilePlace {
  readonly relativePath?: string;
  readonly frameworkPath?: string;
}

/** A tool's mcp file, as an install asks it. */
export interface McpConfigAnswers {
  /** Whether the tool takes the framework config artifact named `configName` into this file. */
  consumes(configName: string): boolean;
  /** Every config artifact this file takes in, with where the canonical source keeps it. */
  consumedRefs(): readonly ConfigRef[];
  /** The file holding `content`, merged the tool's way, at its own path unless `place` says. */
  fileOf(content: string, place?: ConfigFilePlace): InstallationFile;
  /** A plugin's mcp json rewritten to this tool's own shape. */
  transform(mcpJson: string): string;
  /** Undefined when the platform needs no rewrite. */
  launchTransformFor(platform: string): ((content: string) => string) | undefined;
  /** What the plugin contributed before is replaced; a user-owned server is a collision. */
  mergePluginServers(
    existing: string | null,
    incomingTransformed: string,
    previousEntries: ReadonlyMap<string, string>
  ): McpPluginMerge;
  /** Removes the servers a plugin contributed, refusing one edited since. */
  removePluginServers(existing: string, entries: ReadonlyMap<string, string>): string;
  /** The file with `glob` listed in its `instructions`, beside what a person keeps there. */
  withInstruction(existing: string | null, glob: string): string;
  /** The file without `glob` in its `instructions`; the file itself when it is not listed. */
  withoutInstruction(existing: string, glob: string): string;
  /** Whether `relativePath` is the project file the tool's mcp servers live in by default. */
  accepts(relativePath: string): boolean;
  /** Whether the config asset named `fileName` is that file, merged over what a person keeps. */
  isFrameworkPrimeJson(fileName: string): boolean;
  /** The file a project already keeps its mcp servers in, `exists` asking the project. */
  resolveOutputPath(exists: (relativePath: string) => Promise<boolean>): Promise<string>;
  /** The tool's framework-owned config merged over what a person already keeps in the file. */
  frameworkConfigOver(
    baseConfig: string,
    existing: string | null,
    incoming: Record<string, unknown>
  ): string;
}

/** A settings file a tool writes, as an install asks it. */
export interface SettingsFileAnswers {
  /** Whether the tool takes the framework config artifact named `configName` into this file. */
  consumes(configName: string): boolean;
  /** Every config artifact this file takes in, with where the canonical source keeps it. */
  consumedRefs(): readonly ConfigRef[];
  /** Whether this file applies, `installed` telling which tools are there. */
  appliesWith(installed: (toolId: string) => boolean): boolean;
  /** Whether this file applies only because `toolId` is installed. */
  requires(toolId: string): boolean;
  /** Whether this file is the one at `destination`. */
  writes(destination: string): boolean;
  outputPath(): string;
  /** The file holding `content`, merged the tool's way, at its own path unless `place` says. */
  fileOf(content: string, place?: ConfigFilePlace): InstallationFile;
  /** The file's fixed content, loaded through `loadAsset` when it lives in an asset. */
  resolveStaticContent(loadAsset?: (fileName: string) => ConfigAsset): string | null;
}

/** A hooks file a tool writes, as an install asks it. */
export interface HooksFileAnswers {
  /** Whether the tool takes the framework config artifact named `configName` into this file. */
  consumes(configName: string): boolean;
  /** The file holding `content`, merged the tool's way, at its own path unless `place` says. */
  fileOf(content: string, place?: ConfigFilePlace): InstallationFile;
}

/** `delivery` says who writes it: the tool's `install`, the `runtime` step, or its `section`. */
export interface ShippedConfig {
  readonly name: string;
  readonly content: ConfigAsset;
  readonly destination: string;
  readonly delivery: "install" | "runtime" | "section";
}

/** In claiming order: the first that consumes a config artifact writes it. */
export type ConfigWrite =
  | { readonly kind: "mcp"; readonly capability: McpConfigAnswers }
  | { readonly kind: "hooks"; readonly capability: HooksFileAnswers }
  | { readonly kind: "settings"; readonly capability: SettingsFileAnswers };

/** A model and the effort it runs at, in the tool's own ids. */
export interface ModelChoice {
  readonly model: string;
  readonly effort: string;
}

/** The agent roles of one tier, and the model they run on. */
export interface RoleModels extends ModelChoice {
  readonly roles: readonly string[];
}

/** A model id a person chose for a tier, by tier name; an unnamed tier keeps the preset's. */
export type TierOverrides = Readonly<Record<string, string>>;

/** One tier a host is asked about: its preset model, the agent roles on it, the ids the table knows. */
export interface TierChoice {
  readonly tier: string;
  readonly model: string;
  readonly roles: readonly string[];
  readonly known: readonly string[];
}

/** Which providers' models a tool's main session and agents run on, asked and never read. */
export interface AgentModelAnswers {
  /** The providers it runs, in the framework's order. */
  providers(): readonly string[];
  /** The provider whose models a hosted catalog variant pins, or undefined where it has none. */
  hostedVariant(): string | undefined;
  /** The provider, once the tool is known to run it; else refused, naming the ones it runs. */
  supportedProvider(provider: string): string;
  /** The main session's model at the provider; its effort only where its settings take one. */
  mainModel(
    provider: string,
    overrides?: TierOverrides
  ): { readonly model: string; readonly effort?: string };
  /** The agent roles of each tier and their model at the provider, highest tier first. */
  roleModels(provider: string, overrides?: TierOverrides): readonly RoleModels[];
  /** The tiers the tool asks about, lightest first; a tier whose model aidd leaves to the person is absent. */
  tierChoices(provider: string): readonly TierChoice[];
  /** Whether some plans of the tool refuse an agent that pins a model. */
  pinRefusedOnSomePlans(): boolean;
  /** `file` is read from the machine-wide dir where the tool names no user settings file. */
  /** Null when the main session's model stays the tool's choice. */
  mainSettings(): { readonly file: string; readonly schema?: string } | null;
  /** The keys and values the main session's settings take for the provider. */
  mainSettingsValues(provider: string, overrides?: TierOverrides): Readonly<Record<string, string>>;
}

/** An AI assistant, as an outside caller asks it. */
export interface AiToolProfile {
  readonly kind: "ai";
  readonly toolId: AiToolId;
  /** The `.<tool>.md` ending that marks a source file as written for this tool. */
  readonly toolSuffix: string;
  /** Where a built file lands, relative to the project root, ending in a slash. */
  readonly directory: string;
  /** Order is irrelevant: the collected probes are sorted deepest first. */
  distributionPaths(kind: "manifest" | "marketplace"): readonly string[];
  /** Flat when its plugins are injected into the project tree, a marketplace otherwise. */
  frameworkBuildMode(): FrameworkBuildMode;
  /** With a provider, each agent of a tiered role runs on that tier's model there. */
  buildContract(
    mode: FrameworkBuildMode,
    provider?: string,
    overrides?: TierOverrides
  ): ToolBuildContract | null;
  /** Where a flat plugin's file of `section` lands, relative to the project root. */
  flatInstallPath(section: FlatInstallSection, pluginName: string, fileName: string): string;
  /** Limit: matched by `<plugin>-`, so a name prefixing a sibling's claims its files; none does. */
  ownsFlatPath(relativePath: string, pluginName: string): boolean;
  flatRulesPlacement(pluginName: string): { readonly prefix: string; readonly glob: string } | null;
  /** How this tool writes the references of its documents. */
  readonly linkSyntax: LinkSyntax;
  /** The tool's plugin delivery, or null when it declares none. */
  plugins(): PluginAnswers | null;
  /** Whether `--scope user` has anywhere to point this tool: false when it declares no plugins. */
  supportsUserScopeActivation(): boolean;
  /** The commands, agents or rules section the tool declares, or null. */
  markdownSection(kind: "commands" | "agents" | "rules"): MarkdownSectionAnswers | null;
  /** Whether the tool declares a skills section. */
  declaresSkills(): boolean;
  /** The providers its main session and agents can run on, or null when it runs none. */
  agentModels(): AgentModelAnswers | null;
  configFiles(): Readonly<Record<string, string>>;
  /** The runtime modules its plugins need, by asset name. */
  runtimeFiles(): Readonly<Record<string, string>>;
  /** The one shipped config of that name, or undefined when the tool ships none by it. */
  configAsset(name: string): ShippedConfig | undefined;
  /** The mcp file the tool declares, or null. */
  mcpConfig(): McpConfigAnswers | null;
  flatPluginMcp(): McpConfigAnswers | null;
  /** The settings files the tool declares, none when it declares none. */
  settingsFiles(): readonly SettingsFileAnswers[];
  /** The config files an install writes: mcp, then hooks, then each settings file. */
  configWrites(): readonly ConfigWrite[];
  /** Machine-local files an install must ignore and `status` must skip. */
  machineLocalFiles(): readonly string[];
  /** Where it takes a plugin's hooks inside the project, or null when it takes none there. */
  projectHooksDelivery(): ProjectHooksLocation | null;
  /** The file that lists a plugin's rules for a tool reading no rules folder, or null. */
  rulesIndex(): RulesIndexAnswers | null;
  /** Where an earlier release merged a plugin's hooks into the project, or null when none did. */
  releasedProjectHooks(): ProjectHooksLocation | null;
  /** Where its installed rules live and what they end in, or null when it installs none. */
  installedRulesLocation(): { readonly directory: string; readonly extension: string } | null;
  /** Where its own commands sit in the project at `projectRoot`, or null when it declares none. */
  signalDirectoryIn(projectRoot: string): SignalDirectory | null;
}

/** An editor, as an outside caller asks it. */
export interface IdeToolProfile {
  readonly kind: "ide";
  readonly toolId: IdeToolId;
  /** Where a built file lands, relative to the project root, ending in a slash. */
  readonly directory: string;
  /** The settings files the tool declares, none when it declares none. */
  settingsFiles(): readonly SettingsFileAnswers[];
  /** The one shipped config of that name, or undefined when the tool ships none by it. */
  configAsset(name: string): ShippedConfig | undefined;
  /** The config files an install writes: each settings file. */
  configWrites(): readonly ConfigWrite[];
  /** Where its own commands sit in the project at `projectRoot`, or null when it declares none. */
  signalDirectoryIn(projectRoot: string): SignalDirectory | null;
  /** Machine-local files an install must ignore and `status` must skip. */
  machineLocalFiles(): readonly string[];
}

export type ToolProfile = AiToolProfile | IdeToolProfile;
