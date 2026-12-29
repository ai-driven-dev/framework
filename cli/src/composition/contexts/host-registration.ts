import { join } from "node:path";
import {
  type CatalogHostName,
  catalogHostNameOf,
  warnedHostNameOf,
} from "../../contexts/host-registration/application/catalog-host-name.js";
import { CheckMarketplaceSource } from "../../contexts/host-registration/application/check-marketplace-source.use-case.js";
import type { CatalogReaders } from "../../contexts/host-registration/application/register/registration-run.js";
import { VerifyCatalogInstall } from "../../contexts/host-registration/application/verify/verify-catalog-install.use-case.js";
import type {
  MarketplaceGitRefsLayout,
  MarketplaceRegistryLayout,
  PluginRegistryLayout,
} from "../../contexts/host-registration/contract/native-registration-spec.js";
import { gitCatalogShapeOf } from "../../contexts/host-registration/contract/verify/git-catalog-shape.js";
import type { NativeActivation } from "../../contexts/host-registration/domain/native-registration/native-activation.js";
import {
  declaredSettingsRefs,
  registersByProvenRefs,
  registersBySettingsFile,
  supersededSettingsRefs,
  withEnabledPlugins,
  withoutMarketplaces,
} from "../../contexts/host-registration/domain/settings-declaration.js";
import { HostCliAdapter } from "../../contexts/host-registration/infrastructure/host-cli-adapter.js";
import {
  IsolatedHostProfileAdapter,
  type IsolatedHostSpec,
} from "../../contexts/host-registration/infrastructure/isolated-host-profile-adapter.js";
import { HostRegistryMarketplaceSourceReaderAdapter } from "../../contexts/host-registration/infrastructure/marketplace/host-registry-marketplace-source-reader-adapter.js";
import { marketplaceListContract } from "../../contexts/host-registration/infrastructure/marketplace/marketplace-list-parsers.js";
import {
  catalogIdentityReader,
  InstallLocationsByNameReader,
} from "../../contexts/host-registration/infrastructure/marketplace/marketplace-registry-reader.js";
import { NativeMarketplaceSourceReaderAdapter } from "../../contexts/host-registration/infrastructure/marketplace/native-marketplace-source-reader-adapter.js";
import { TomlMarketplaceRefsReader } from "../../contexts/host-registration/infrastructure/marketplace/toml-marketplace-refs-reader.js";
import { EnabledPluginsMapReader } from "../../contexts/host-registration/infrastructure/plugin-registry/enabled-plugins-map-reader.js";
import { PluginEntriesByScopeReader } from "../../contexts/host-registration/infrastructure/plugin-registry/plugin-entries-by-scope-reader.js";
import { TomlPluginTablesReader } from "../../contexts/host-registration/infrastructure/plugin-registry/toml-plugin-tables-reader.js";
import { PluginServerAdapter } from "../../contexts/host-registration/infrastructure/server/plugin-server-adapter.js";
import type { HostActions } from "../../contexts/host-registration/ports/host-actions.js";
import type { HostMarketplaceRegistry } from "../../contexts/host-registration/ports/host-marketplace-registry.js";
import type {
  HostMarketplaceGitRefs,
  HostMarketplaceSources,
} from "../../contexts/host-registration/ports/host-marketplace-sources.js";
import type { HostPluginRegistry } from "../../contexts/host-registration/ports/host-plugin-registry.js";
import type { RegistrationRecordRepository } from "../../contexts/host-registration/ports/registration-record-repository.js";
import type {
  PluginServerHosts,
  ServerHost,
} from "../../contexts/host-registration/ports/server/plugin-server-hosts.js";
import type { ServerPluginLedger } from "../../contexts/host-registration/ports/server/server-plugin-ledger.js";
import { DuplicateToolIdError } from "../../contexts/tools/contract/errors/tools.error.js";
import type { HostLocation } from "../../contexts/tools/contract/home-path.js";
import type { ToolCatalog } from "../../contexts/tools/contract/tool-catalog.js";
import type { SettingsDeclarationRules } from "../../orchestration/sync/settings/plugin-refs-run.js";
import { asPlainObject } from "../../shared/domain/reading/plain-object.js";
import { UnregisteredToolError } from "../../shared/domain/shared.error.js";
import type { AiToolId, ToolId } from "../../shared/domain/tool.js";
import { makeTemporaryDirectory } from "../../shared/infrastructure/file-adapter.js";
import {
  ToolKeyedJsonFile,
  type ToolKeyedJsonFileDeps,
} from "../../shared/infrastructure/tool-keyed-json-file.js";
import type { FileReader } from "../../shared/ports/file-reader.js";
import type { Logger } from "../../shared/ports/logger.js";
import { REGISTERED_PROFILES, type RegisteredProfile } from "../tool-profiles/index.js";
import type { RegisteredCatalog } from "./tools.js";

export function catalogHostNamesOf(
  fs: FileReader,
  tools: Pick<ToolCatalog, "aiProfile">
): CatalogHostName {
  return catalogHostNameOf(catalogReaders(fs).identities, (toolId) => tools.aiProfile(toolId));
}

export function settingsDeclarationOf(deps: {
  readonly fs: FileReader;
  readonly tools: Pick<ToolCatalog, "aiProfile">;
  readonly logger: Logger;
}): SettingsDeclarationRules {
  return {
    withoutMarketplaces,
    withEnabledPlugins,
    supersededRefs: supersededSettingsRefs,
    registersBySettingsFile,
    registersByProvenRefs,
    declaredRefs: declaredSettingsRefs,
    hostNameOf: warnedHostNameOf(catalogHostNamesOf(deps.fs, deps.tools), deps.logger),
  };
}

export function catalogReaders(fs: FileReader): CatalogReaders {
  const identities = catalogIdentityReader(fs);
  return { identities, checkSource: new CheckMarketplaceSource(fs, identities) };
}

/** A layout declared in a profile with no line here fails to compile. */
const PLUGIN_READERS = {
  "plugin-entries-by-scope": (file) => new PluginEntriesByScopeReader(file),
  "toml-plugin-tables": (file) => new TomlPluginTablesReader(file),
  "enabled-plugins-map": (file) => new EnabledPluginsMapReader(file),
} satisfies Record<PluginRegistryLayout, (file: string) => HostPluginRegistry>;

const GIT_REFS_READERS = {
  "toml-marketplace-tables": (file) => new TomlMarketplaceRefsReader(file),
} satisfies Record<MarketplaceGitRefsLayout, (file: string) => HostMarketplaceGitRefs>;

const MARKETPLACE_READERS = {
  "install-locations-by-name": (file) => new InstallLocationsByNameReader(file),
} satisfies Record<MarketplaceRegistryLayout, (file: string) => HostMarketplaceRegistry>;

/** A tool registered twice is refused rather than resolved to its first copy. */
export function nativeRegistrationsOf(
  profiles: readonly RegisteredProfile[]
): ReadonlyMap<ToolId, NativeActivation> {
  const seen = new Set<ToolId>();
  const registrations = new Map<ToolId, NativeActivation>();
  for (const profile of profiles) {
    if (seen.has(profile.toolId)) throw new DuplicateToolIdError(profile.toolId);
    seen.add(profile.toolId);
    const activation = profile.kind === "ai" ? profile.nativeActivation() : undefined;
    if (activation !== undefined) registrations.set(profile.toolId, activation);
  }
  return registrations;
}

interface MutableWiring {
  hostActions: Map<string, HostActions>;
  pluginRegistries: Map<AiToolId, HostPluginRegistry>;
  marketplaceRegistries: Map<AiToolId, HostMarketplaceRegistry>;
  marketplaceSources: Map<AiToolId, HostMarketplaceSources>;
  pluginServers: Map<ToolId, ServerHost>;
  isolatedHosts: Map<AiToolId, IsolatedHostSpec>;
}

export interface HostRegistrationDeps {
  /** Keyed by the binary each activation declares. */
  hostActions: ReadonlyMap<string, HostActions>;
  pluginRegistries: ReadonlyMap<AiToolId, HostPluginRegistry>;
  marketplaceRegistries: ReadonlyMap<AiToolId, HostMarketplaceRegistry>;
  marketplaceSources: ReadonlyMap<AiToolId, HostMarketplaceSources>;
  pluginServers: ReadonlyMap<ToolId, ServerHost>;
  verifyCatalogInstall: VerifyCatalogInstall;
}

/** A new tool costs its profile and no edit here, a new layout one reader and one table line. */
export function wireHostRegistration(
  tools: RegisteredCatalog,
  location: HostLocation,
  registrations: ReadonlyMap<ToolId, NativeActivation> = nativeRegistrationsOf(REGISTERED_PROFILES)
): HostRegistrationDeps {
  const wiring: MutableWiring = {
    hostActions: new Map(),
    pluginRegistries: new Map(),
    marketplaceRegistries: new Map(),
    marketplaceSources: new Map(),
    pluginServers: new Map(),
    isolatedHosts: new Map(),
  };
  for (const aiId of tools.inHelpOrder("ai")) {
    const server = tools.aiProfile(aiId).pluginServer();
    if (server !== undefined) {
      wiring.pluginServers.set(aiId, {
        binary: server.binary,
        server: new PluginServerAdapter(server),
      });
    }
    if (tools.aiProfile(aiId).nativeActivation() === undefined) continue;
    const activation = registrations.get(aiId);
    if (activation === undefined) throw new UnregisteredToolError(aiId);
    wireHost({ aiId, activation, location }, wiring);
  }
  const { isolatedHosts, ...wired } = wiring;
  const profiles = new IsolatedHostProfileAdapter(
    isolatedHosts,
    (spec, env) => new HostCliAdapter(spec.binary, spec.shape, env),
    makeTemporaryDirectory
  );
  return { ...wired, verifyCatalogInstall: new VerifyCatalogInstall(profiles) };
}

/** The host a tool's activation drives when it adds a Git catalog with no login, none for a
 * tool that does not. */
function isolatedHostOf(activation: NativeActivation): IsolatedHostSpec | undefined {
  const shape = gitCatalogShapeOf(activation.cliShape());
  return shape === undefined ? undefined : { binary: activation.hostBinary(), shape };
}

interface HostToWire {
  aiId: AiToolId;
  activation: NativeActivation;
  location: HostLocation;
}

function wireHost(host: HostToWire, wiring: MutableWiring): void {
  const { aiId, activation, location } = host;
  const binary = activation.hostBinary();
  wiring.hostActions.set(binary, new HostCliAdapter(binary, activation.cliShape()));
  const isolated = isolatedHostOf(activation);
  if (isolated !== undefined) wiring.isolatedHosts.set(aiId, isolated);
  const pluginRegistry = activation.pluginRegistryAt(location.home(), location.env);
  if (pluginRegistry !== undefined)
    wiring.pluginRegistries.set(aiId, PLUGIN_READERS[pluginRegistry.layout](pluginRegistry.path));
  const registry = marketplaceRegistryOf(host, wiring);
  const sources = activation.marketplaceSourcesDeclaration();
  if (sources?.from === "marketplace-registry" && registry !== undefined)
    wiring.marketplaceSources.set(aiId, new HostRegistryMarketplaceSourceReaderAdapter(registry));
  if (sources?.from === "list-command")
    wiring.marketplaceSources.set(
      aiId,
      new NativeMarketplaceSourceReaderAdapter(
        marketplaceListContract(binary, sources),
        gitRefsOf(host, sources.gitRefsInUserSettings)
      )
    );
}

function gitRefsOf(
  { activation, location }: HostToWire,
  layout: MarketplaceGitRefsLayout | undefined
): HostMarketplaceGitRefs | undefined {
  const file =
    layout === undefined ? undefined : activation.userSettingsFile(location.home(), location.env);
  return layout === undefined || file === undefined ? undefined : GIT_REFS_READERS[layout](file);
}

function marketplaceRegistryOf(
  { aiId, activation, location }: HostToWire,
  wiring: MutableWiring
): HostMarketplaceRegistry | undefined {
  const declared = activation.marketplaceRegistryAt(location.home(), location.env);
  if (declared === undefined) return undefined;
  const registry = MARKETPLACE_READERS[declared.layout](declared.path);
  wiring.marketplaceRegistries.set(aiId, registry);
  return registry;
}

export function registrationRecordFile(
  dir: () => string,
  deps: ToolKeyedJsonFileDeps
): RegistrationRecordRepository {
  return new ToolKeyedJsonFile(
    () => join(dir(), "host-registrations.json"),
    deps,
    (value) => {
      const record = asPlainObject(value);
      return record === null ? null : { ...record };
    }
  );
}

export function pluginServerHostsOver(servers: ReadonlyMap<ToolId, ServerHost>): PluginServerHosts {
  return { of: (toolId) => servers.get(toolId) };
}

export function serverPluginLedgerFile(
  dir: () => string,
  deps: ToolKeyedJsonFileDeps
): ServerPluginLedger {
  return new ToolKeyedJsonFile(
    () => join(dir(), "host-server-plugins.json"),
    deps,
    (value): readonly string[] | null =>
      Array.isArray(value) && value.every((id) => typeof id === "string") ? value : null
  );
}
