import type { CatalogFormat } from "../../../shared/domain/plugin/catalog-format.js";
import type { Scope } from "../../../shared/domain/scope.js";
import type { EnvironmentReader, HomePath } from "../../tools/contract/home-path.js";
import type { CatalogAnswering } from "../../tools/contract/tool-catalog.js";
import type { MarketplaceSettingsInput } from "../../tools/contract/tool-vocabulary.js";

/** The names describe the file's shape, never the tool, so another host can reuse them. */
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

/** How a host's binary pins a Git catalog to a ref: after a `#` in the URL, or as a flag. */
export type GitCatalogRefForm =
  | { readonly form: "url-fragment" }
  | { readonly form: "flag"; readonly flag: string };

/** What a host's binary does with a Git catalog it adds with no login: how it pins a ref, and
 * the variables that hold every file it writes, so a run can be pointed at a directory of its
 * own. */
export interface UnattendedGitCatalog {
  readonly ref: GitCatalogRefForm;
  /** How the marketplace build of this tool writes the plugins of its catalog. */
  readonly catalogFormat: CatalogFormat;
  readonly stateVariables: readonly string[];
}

/** Where a host's registry lives under the home directory, and the layout its file is read as. */
export interface HostRegistryDeclaration<Layout extends string> {
  readonly location: HomePath;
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
      /** Where the list names a Git catalog's URL and not its ref: the user settings file
       * keeps it, in this layout. */
      readonly gitRefsInUserSettings?: MarketplaceGitRefsLayout;
    };

/** How a host's own settings file keeps the ref each Git catalog was added at. */
export type MarketplaceGitRefsLayout = "toml-marketplace-tables";

/** Driving the command is preferred to writing the file; `binary` keys the `HostActions`. */
export interface NativeActivationSpec {
  /** Names the host's executable and keys the matching `HostActions`. Refused when empty. */
  binary: string;
  /** Project maps to Claude's local scope: an absolute path is wrong in shared settings. */
  scopeArgs?: Readonly<Record<Scope, readonly string[]>>;
  /** Removal args when no project uses it; no scope also uninstalls plugins (measured, Claude). */
  userRemoveArgs?: readonly string[];
  /** The host keeps an uninstalled ref, disabled: it cannot be told from a disabled one. */
  uninstallLeavesRefDisabled?: boolean;
  /** Permits reclaiming a name, so declare it only alongside `sourceCheckVerb`. */
  forceRemoveArgs?: readonly string[];
  /** Measured on claude: removing a marketplace also deletes its plugins' options, secrets and
   * data, so a switch between catalogs asks first. */
  removalDropsPluginData?: true;
  /** Exit code tells a gone source. Limit: copilot only; Claude succeeds on a missing path. */
  sourceCheckVerb?: string;
  /** Omit when plugins are not enabled through the CLI. */
  upgradeVerb?: string;
  /** Exact host command to update one installed plugin ref; Codex declares none. */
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
  /** Declared only where the binary adds a Git catalog at a ref with no login; it requires a
   * marketplace build, since that is what the catalog serves. */
  unattendedGitCatalog?: UnattendedGitCatalog;
  /** This tool's own plugin registry: the file it keeps and the layout it is read as. Read by
   * `doctor` to compare what the host loads with what a manifest claims. Omit for a tool whose
   * registry was never measured; it is then reported unanswerable rather than assumed to agree. */
  pluginRegistry?: HostRegistryDeclaration<PluginRegistryLayout>;
  /** Declared for Claude alone, which names a registration from its catalog and repoints. */
  marketplaceRegistry?: HostRegistryDeclaration<MarketplaceRegistryLayout>;
  /** Omit and no source witness exists; `from: "marketplace-registry"` requires the registry. */
  marketplaceSources?: MarketplaceSourcesDeclaration;
  /** Declared only where the host leaves something after `clean`; no path is invented otherwise. */
  pluginCacheDir?: HomePath;
  /** Read by a diagnostic; aidd writes into it only the main session's keys, one by one. */
  userSettingsPath?: HomePath;
}

/** Read only by marketplace settings synchronisation, apart from the plugin layout. */
export interface MarketplaceSettings {
  settingsPath: string;
  settingsKey: string;
  enabledPluginsKey?: string;
  /** Only project native refs proven during this run may be projected into this file. */
  declarativePluginActivationRequiresNativeProof?: boolean;
  /** Its own uncommitted file of absolute paths; `null` rather than a file teammates share. */
  marketplacesSettingsPath: string | null;
  /** Whether the tool can express the source, so an entry is written. */
  declaresMarketplace(input: MarketplaceSettingsInput): boolean;
}

/** A host that takes plugins through a server it starts on demand, not plugin verbs. */
export interface PluginServerSpec {
  readonly binary: string;
  /** What starts the server on a free port and opens nothing. */
  readonly args: readonly string[];
  /** First group is the server's address, second the bearer token every call carries. */
  readonly bannerPattern: string;
  /** The route plugins are installed to and listed from; one is removed at `<id>:remove`. */
  readonly pluginsPath: string;
  /** The refusal code that says a plugin is not installed, which a removal reads as done. */
  readonly notInstalledCode: number;
}

/** What a tool's own plugin CLI declares about itself. */
export interface NativeActivationAnswers {
  /** The executable the host's plugin CLI is run by: the key its driver and registry answer to. */
  hostBinary(): string;
  /** Whether the host's own CLI can update one installed plugin ref. */
  refreshesOnePlugin(): boolean;
  /** Whether the host keeps a registry of marketplaces that this CLI can read. */
  keepsMarketplaceRegistry(): boolean;
  /** Whether removing a marketplace loses what its plugins kept: options, secrets, data. */
  removalDropsPluginData(): boolean;
  /** Where the host leaves its plugin cache, or undefined when it declares none. */
  pluginCacheRoot(home: string, env: EnvironmentReader): string | undefined;
  /** The host's own user-scope settings file under `home`, or undefined when none is declared. */
  userSettingsFile(home: string, env: EnvironmentReader): string | undefined;
}

/** The refs a settings file gains and the superseded ones it loses. */
export interface EnabledPluginRefs {
  readonly add: readonly string[];
  readonly drop: readonly string[];
}

export interface MarketplaceRegistrationAnswers {
  /** The project file shared with teammates, where marketplaces are declared. */
  sharedSettingsFile(): string;
  /** The key under which a shared file declares its marketplaces. */
  marketplacesKey(): string;
  enabledPluginsKey(): string | null;
  declaresMarketplace(input: MarketplaceSettingsInput): boolean;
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
  /** Whether enabling a plugin acts on the whole machine: its CLI takes no scope, or has none. */
  pluginEnablementIsMachineGlobal(): boolean;
}

/** The catalog the composition hands a reader of native registrations. */
export type NativeHostCatalog = CatalogAnswering<NativeRegistrationAnswers>;
