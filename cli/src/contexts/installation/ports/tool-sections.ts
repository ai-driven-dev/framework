import type { AiToolId, IdeToolId, ToolId } from "../../../shared/domain/tool.js";
import type { EnvironmentReader } from "../../tools/contract/home-path.js";
import type { CatalogAnswering } from "../../tools/contract/tool-catalog.js";
import type {
  AgentModelAnswers,
  ConfigWrite,
  McpConfigAnswers,
  PluginAnswers,
  RulesIndexAnswers,
  SettingsFileAnswers,
  ShippedConfig,
} from "../../tools/contract/tool-profile.js";
import type {
  ProjectHooksLocation,
  SignalDirectory,
} from "../../tools/contract/tool-vocabulary.js";

// The tools context owns the profile; the real one satisfies every shape here.
/** The host-registration context owns the declaration; composition hands over the profile. */
export interface NativeActivationAnswers {
  hostBinary(): string;
  refreshesOnePlugin(): boolean;
  keepsMarketplaceRegistry(): boolean;
  removalDropsPluginData(): boolean;
  pluginCacheRoot(home: string, env: EnvironmentReader): string | undefined;
  userSettingsFile(home: string, env: EnvironmentReader): string | undefined;
}

/** What an AI profile answers about its native registration, once the composition assembled it. */
export interface NativeRegistrationReach extends EnabledPluginsSection {
  nativeActivation(): NativeActivationAnswers | undefined;
  hostRefInUse(enabled: boolean): boolean;
  pluginEnablementIsMachineGlobal(): boolean;
}

/** The catalog the installation is handed: its AI profiles answer their native registration. */
export type InstallationCatalog = CatalogAnswering<NativeRegistrationReach>;

export interface ToolFootprint {
  readonly toolId: ToolId;
  readonly directory: string;
  machineLocalFiles(): readonly string[];
  signalDirectoryIn(projectRoot: string): SignalDirectory | null;
}

export interface ConfigFilesSection {
  readonly toolId: AiToolId;
  configFiles(): Readonly<Record<string, string>>;
}

export interface RuntimeConfigSection extends ConfigFilesSection {
  runtimeFiles(): Readonly<Record<string, string>>;
}

export interface ConfigWritesSection {
  configWrites(): readonly ConfigWrite[];
}

/** Whose value wins in each settings file a tool declares. */
export interface SettingsOwnershipSection {
  settingsFiles(): readonly Pick<SettingsFileAnswers, "writes" | "keepsPersonsValues">[];
}

/** What an install merges into the settings files a tool declares, and where it keeps it. */
export interface ShippedSettingsSection {
  settingsFiles(): readonly Pick<SettingsFileAnswers, "writes">[];
  configAssets(): readonly Pick<ShippedConfig, "content" | "delivery" | "destination">[];
}

export interface AgentModelSection {
  agentModels(): AgentModelAnswers | null;
  nativeActivation(): NativeActivationAnswers | undefined;
  plugins(): PluginAnswers | null;
}

export interface PluginPlacement {
  readonly toolId: AiToolId;
  plugins(): PluginAnswers | null;
}

export interface ActivatedTool {
  readonly toolId: AiToolId;
  nativeActivation(): NativeActivationAnswers | undefined;
}

export interface HostRefCountingTool {
  readonly toolId: AiToolId;
  hostRefInUse(enabled: boolean): boolean;
}

export interface PluginEnablementReach {
  pluginEnablementIsMachineGlobal(): boolean;
}

export interface NativeHostTool extends ActivatedTool, HostRefCountingTool, PluginEnablementReach {}

export interface ProjectHooksSection {
  readonly toolId: AiToolId;
  projectHooksDelivery(): ProjectHooksLocation | null;
  releasedProjectHooks(): ProjectHooksLocation | null;
}

export interface FlatMcpSection {
  readonly toolId: AiToolId;
  flatPluginMcp(): McpConfigAnswers | null;
  flatRulesPlacement(pluginName: string): { readonly prefix: string; readonly glob: string } | null;
  rulesIndex(): RulesIndexAnswers | null;
}

/** The shared settings file a tool enables its plugins in. */
export interface EnabledPluginsSection {
  marketplaceRegistration(): {
    sharedSettingsFile(): string;
    /** The key under which the host declares the marketplaces it was told to register. */
    marketplacesKey(): string;
    enabledPluginsKey(): string | null;
    requiresNativeProof(): boolean;
  } | null;
}

export type ProjectPluginIntegration = PluginPlacement & ProjectHooksSection & FlatMcpSection;

export type ReportedTool = ToolFootprint &
  ({ readonly kind: "ide" } | ({ readonly kind: "ai" } & ProjectHooksSection));

export type RestoredIdeTool = {
  readonly kind: "ide";
  readonly toolId: IdeToolId;
} & ConfigWritesSection;

export type RestoredAiTool = { readonly kind: "ai" } & ConfigWritesSection & ConfigFilesSection;

export type RestoredTool = RestoredIdeTool | RestoredAiTool;
