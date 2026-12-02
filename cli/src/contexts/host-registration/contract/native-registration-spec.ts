import type { Scope } from "../../../shared/domain/scope.js";
import type { EnvironmentReader, HomePath, HomeTemplate } from "../../tools/contract/home-path.js";
import type { CatalogAnswering } from "../../tools/contract/tool-catalog.js";
import type { MarketplaceSettingsInput } from "../../tools/contract/tool-vocabulary.js";

/** The names describe the file's shape, never the tool, so a second host with the same shape declares the same layout. */
export type PluginRegistryLayout =
  | "plugin-entries-by-scope"
  | "toml-plugin-tables"
  | "enabled-plugins-map";

/** How a host's own marketplace registry is laid out. */
export type MarketplaceRegistryLayout = "install-locations-by-name";

/** How a host's marketplace list answers when asked for JSON. */
export type MarketplaceListLayout = "marketplaces-with-source" | "name-source-rows";

/** How a host's `plugin list --json` answers. */
export type PluginListLayout = "id-scope-rows" | "installed-plugin-ids" | "name-marketplace-rows";

/** Where a host's registry lives under the home directory, and the layout its file is read as. */
export interface HostRegistryDeclaration<Layout extends string> {
  readonly location: HomeTemplate;
  readonly layout: Layout;
}

export type MarketplaceSourcesDeclaration =
  | { readonly from: "marketplace-registry" }
  | {
      readonly from: "list-command";
      readonly args: readonly string[];
      readonly layout: MarketplaceListLayout;
      /** How the host is named in what a parse refuses. */
      readonly hostLabel: string;
      readonly unavailableMessage: string;
      readonly unverifiedMessage: string;
    };

/** Driving the command is preferred to writing the file, so the tool owns its own configuration; `binary` keys the matching `HostActions`. */
export interface NativeActivationSpec {
  /** Names the host's executable and keys the matching `HostActions`. Refused when empty. */
  binary: string;
  /** One mapping serves add and remove: omitting the scope the add used drops Claude's declaration from every scope. A project-scoped marketplace maps to Claude's local scope since it names an absolute path. */
  scopeArgs?: Readonly<Record<Scope, readonly string[]>>;
  /** Scope arguments for user-scope removal when no project uses the marketplace: a remove naming no scope also uninstalls that project's plugins. */
  userRemoveArgs?: readonly string[];
  /** The host keeps an uninstalled ref, disabled, so a disabled ref cannot be told from one the person disabled. */
  uninstallLeavesRefDisabled?: boolean;
  /** Permits reclaiming a name, so declare it only alongside `sourceCheckVerb`. */
  forceRemoveArgs?: readonly string[];
  /** Proven on copilot only; Claude reports success on a missing path. */
  sourceCheckVerb?: string;
  /** Omit when plugins are not enabled through the CLI. */
  upgradeVerb?: string;
  /** Exact host command for updating one installed plugin ref. Copilot declares `update`; Codex does not. */
  updateVerb?: string;
  /** Verb this CLI uses to enable a plugin, after `plugin`. */
  enableVerb: string;
  /** `remove` for codex, `uninstall` for claude and copilot. */
  disableVerb: string;
  /** Claude needs `--yes` on install and uninstall alike: a headless stdin can answer no prompt. */
  pluginArgs?: readonly string[];
  /** How the host's own plugin list answers, read before a forced marketplace removal. */
  pluginListLayout?: PluginListLayout;
  /** For a host whose list names the plugin directory but not the version it offers. */
  catalogManifestPath?: string;
  /** Omit for a tool whose registry was never measured: it is reported unanswerable, not assumed to agree. */
  pluginRegistry?: HostRegistryDeclaration<PluginRegistryLayout>;
  /** Declared for Claude alone, which derives a registration's name from the source's catalog and silently repoints a same-named entry. */
  marketplaceRegistry?: HostRegistryDeclaration<MarketplaceRegistryLayout>;
  /** Omit and no source witness exists; `from: "marketplace-registry"` requires `marketplaceRegistry`. */
  marketplaceSources?: MarketplaceSourcesDeclaration;
  /** Declared only where the host leaves something after `clean`: claude keeps the built tree marked `.orphaned_at`, codex an empty `cache/<hostName>/` shell; no path is invented for a tool that omits it. */
  pluginCacheDir?: HomeTemplate;
  /** Never written by aidd, read by a diagnostic alone. */
  userSettingsPath?: HomePath;
}

/** Read only by marketplace settings synchronisation, apart from the plugin layout. */
export interface MarketplaceSettings {
  settingsPath: string;
  settingsKey: string;
  enabledPluginsKey?: string;
  /** Only project native refs proven during this run may be projected into this file. */
  declarativePluginActivationRequiresNativeProof?: boolean;
  /** A path names a file of its own, uncommitted and unhashed since it holds absolute paths; `null` means no machine-local file, its shared one being for teammates. */
  marketplacesSettingsPath: string | null;
  /** `null` when the tool cannot express its source, so no key is written. */
  toEntryKey(input: MarketplaceSettingsInput): string | null;
}

/** A host that takes plugins through a server it starts on demand, not plugin verbs. */
export interface PluginServerSpec {
  readonly binary: string;
  /** What starts the server on a free port and opens nothing. */
  readonly args: readonly string[];
  /** First group is the server's address, second the bearer token every call carries. */
  readonly bannerPattern: string;
  /** The route plugins are installed to and listed from; one is removed at `<route>/<id>:remove`. */
  readonly pluginsPath: string;
  /** The refusal code that says a plugin is not installed, which a removal reads as done. */
  readonly notInstalledCode: number;
}

/** What a tool's own plugin CLI declares about itself. */
export interface NativeActivationAnswers {
  /** The executable the host's own plugin CLI is run by: the key its driver and registry answer to. */
  hostBinary(): string;
  /** Whether the host's own CLI can update one installed plugin ref. */
  refreshesOnePlugin(): boolean;
  /** Whether the host keeps a registry of marketplaces that this CLI can read. */
  keepsMarketplaceRegistry(): boolean;
  /** Where the host leaves its plugin cache under `home`, or undefined when it declares none. */
  pluginCacheRoot(home: string): string | undefined;
  /** The host's own user-scope settings file under `home`, or undefined when none is declared. */
  userSettingsFile(home: string, env: EnvironmentReader): string | undefined;
}

export interface MarketplaceRegistrationAnswers {
  /** The project file shared with teammates, where marketplaces are declared. */
  sharedSettingsFile(): string;
  /** The key under which a shared file declares its marketplaces. */
  marketplacesKey(): string;
  enabledPluginsKey(): string | null;
  entryKeyFor(input: MarketplaceSettingsInput): string | null;
  /** Whether a declarative plugin entry may only be projected once the host proved the ref. */
  requiresNativeProof(): boolean;
  /** The marketplace names a parsed settings file declares, whether as a list or as a map. */
  declaredMarketplaceNames(parsed: unknown): ReadonlySet<string>;
  /** The directory each declared marketplace names as its source, for those that name one. */
  declaredMarketplaceSources(parsed: unknown): ReadonlyMap<string, string>;
  /** The files its registrations keep on this machine, none when it keeps none. */
  machineLocalFiles(): readonly string[];
}

export interface NativeRegistrationSection {
  readonly activation?: NativeActivationSpec;
  /** A host with no plugin verbs, which takes plugins through its own server. */
  readonly pluginServer?: PluginServerSpec;
  readonly marketplace?: MarketplaceSettings;
}

export interface NativeRegistrationAnswers {
  /** The tool's native plugin CLI declaration, or undefined when it has none. */
  nativeActivation(): NativeActivationAnswers | undefined;
  /** The server the tool takes plugins through, or undefined when it has none. */
  pluginServer(): PluginServerSpec | undefined;
  /** Its marketplace registration in the shared settings file, or null for a tool driving none. */
  marketplaceRegistration(): MarketplaceRegistrationAnswers | null;
  /** Every ref counts for a tool with no native CLI. */
  hostRefInUse(enabled: boolean): boolean;
  /** Whether enabling a plugin acts on the whole machine: its own CLI takes no scope, or it has none. */
  pluginEnablementIsMachineGlobal(): boolean;
}

/** The catalog the composition hands a reader of native registrations. */
export type NativeHostCatalog = CatalogAnswering<NativeRegistrationAnswers>;
