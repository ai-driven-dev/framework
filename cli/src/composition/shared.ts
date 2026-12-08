import { join } from "node:path";
import pkg from "../../package.json" with { type: "json" };
import { hostPortsOver } from "../contexts/host-registration/application/host-ports-over.js";
import type { CatalogSwitchPolicy } from "../contexts/host-registration/application/register/registration-run.js";
import { HeldServerPlugins } from "../contexts/host-registration/application/server/held-server-plugins.use-case.js";
import { RemoveServerPlugins } from "../contexts/host-registration/application/server/remove-server-plugins.use-case.js";
import { SyncServerPlugins } from "../contexts/host-registration/application/server/sync-server-plugins.use-case.js";
import { WithdrawFromHost } from "../contexts/host-registration/application/withdraw/withdraw-from-host.use-case.js";
import { ConfigFileMergerAdapter } from "../contexts/installation/infrastructure/config-file-merger-adapter.js";
import { ManifestRepositoryAdapter } from "../contexts/installation/infrastructure/manifest-repository-adapter.js";
import { PlatformAdapter } from "../contexts/installation/infrastructure/platform-adapter.js";
import { UserManifestRepositoryAdapter } from "../contexts/installation/infrastructure/user-manifest-repository-adapter.js";
import type { HostLocation } from "../contexts/tools/contract/home-path.js";
import { JsoncWriter } from "../contexts/tools/infrastructure/jsonc-writer.adapter.js";
import { pluginManifestProbes } from "../contexts/translate/domain/plugin-format.js";
import { InquirerPrompterAdapter } from "../presentation/terminal/inquirer-prompter.adapter.js";
import { OutputAdapter } from "../presentation/terminal/output.adapter.js";
import type { Output } from "../presentation/terminal/output.model.js";
import { SilentPrompterAdapter } from "../presentation/terminal/silent-prompter.adapter.js";
import type { HintedMessage } from "../shared/domain/describe-error.js";
import { AIDD_DIR } from "../shared/domain/layout/aidd-layout.js";
import { atomicWriteFile } from "../shared/infrastructure/atomic-write.js";
import { EnvironmentAdapter } from "../shared/infrastructure/environment-adapter.js";
import { FileAdapter } from "../shared/infrastructure/file-adapter.js";
import { GitAdapter } from "../shared/infrastructure/git-adapter.js";
import { HttpClient } from "../shared/infrastructure/http-client.js";
import { wireAuth } from "./contexts/auth.js";
import { wireDistribution } from "./contexts/distribution.js";
import {
  pluginServerHostsOver,
  serverPluginLedgerFile,
  wireHostRegistration,
} from "./contexts/host-registration.js";
import {
  heldByMachineLock,
  registrationRecordStore,
  wireMachineClaims,
} from "./contexts/machine-claims.js";
import type { RegisteredCatalog } from "./contexts/tools.js";
import { hostLocationOf, userConfigDirOf } from "./user-config-dir.js";

/** The one runner of every git call of the CLI, under the environment of the process. */
export const gitRunner = new GitAdapter(process.env);

const plainText = (message: string | HintedMessage): string =>
  typeof message === "string" ? message : message.text;

/** `words` says a caught value a log line carries and `describeMessage` a message with its hint. */
export function outputEndingWith(
  end: (code: number) => never,
  words: (cause: unknown) => string = String,
  describeMessage: (message: string | HintedMessage) => string = plainText
): (verbose: boolean) => Output {
  return (verbose) => new OutputAdapter(verbose, end, words, describeMessage);
}

export function createOutput(verbose: boolean): Output {
  return outputEndingWith((code) => process.exit(code))(verbose);
}

export interface BaseOptions {
  projectRoot: string;
  verbose: boolean;
  token?: string;
  /** Whether a host's catalog may be switched where that loses plugin data: asked, granted, or
   * by default refused. */
  catalogSwitch?: CatalogSwitchPolicy;
  output?: Output;
  tools: RegisteredCatalog;
  environment?: NodeJS.ProcessEnv;
}

function terminalPrompter() {
  return process.stdout.isTTY ? new InquirerPrompterAdapter() : new SilentPrompterAdapter();
}

/** Read once and reused wherever a use case needs the scope a plugin is actually registered at. */
function wireHost(parts: {
  tools: RegisteredCatalog;
  fs: ConfigFileMergerAdapter;
  logger: Output;
  location: HostLocation;
}) {
  const { tools, fs, logger, location } = parts;
  const {
    hostActions: nativePluginActivators,
    marketplaceRegistries: hostMarketplaceRegistries,
    marketplaceSources: nativeSources,
    pluginRegistries: hostPluginRegistries,
    pluginServers,
    verifyCatalogInstall,
  } = wireHostRegistration(tools, location);
  const nativeHostPorts = hostPortsOver({
    activators: nativePluginActivators,
    pluginRegistries: hostPluginRegistries,
    marketplaceRegistries: hostMarketplaceRegistries,
    sources: nativeSources,
  });
  const withdrawFromHost = new WithdrawFromHost(fs, logger, nativeHostPorts);
  return {
    nativePluginActivators,
    hostMarketplaceRegistries,
    hostPluginRegistries,
    nativeSources,
    nativeHostPorts,
    withdrawFromHost,
    verifyCatalogInstall,
    pluginServerHosts: pluginServerHostsOver(pluginServers),
  };
}

type Logging = ReturnType<typeof createOutput>;

function wireStorage(
  { projectRoot, tools }: BaseOptions,
  logger: Logging,
  userConfigDir: () => string
) {
  const fs = new ConfigFileMergerAdapter(new FileAdapter(logger), new JsoncWriter(), logger);
  const resolveToolId = (raw: string) => tools.toolId(raw);
  const files = { atomicWriter: atomicWriteFile, resolveToolId, coOwned: coOwnedIn(tools) };
  const manifestRepo = new ManifestRepositoryAdapter(projectRoot, {
    ...files,
    records: registrationRecordStore(() => join(projectRoot, AIDD_DIR), files),
  });
  const userManifestRepo = heldByMachineLock(
    new UserManifestRepositoryAdapter(userConfigDir, {
      ...files,
      records: registrationRecordStore(userConfigDir, files),
    })
  );
  const serverPluginLedger = serverPluginLedgerFile(userConfigDir, files);
  return { fs, manifestRepo, userManifestRepo, serverPluginLedger };
}

function wireRemote(
  { projectRoot, token, tools }: BaseOptions,
  { logger, fs, environment, userConfigDir }: RemoteInputs
) {
  const http = new HttpClient();
  const auth = wireAuth({
    projectRoot,
    logger,
    http,
    environment,
    userConfigDir,
    explicitToken: token,
  });
  const distribution = wireDistribution({
    fs,
    http,
    tokenProvider: auth.tokenProvider,
    git: gitRunner,
    logger,
    projectRoot,
    userConfigDir,
    manifestProbes: pluginManifestProbes(tools),
  });
  return { http, environment, ...auth, ...distribution };
}

type MergingFileSystem = ReturnType<typeof wireStorage>["fs"];

interface RemoteInputs {
  logger: Logging;
  fs: MergingFileSystem;
  environment: EnvironmentAdapter;
  userConfigDir: () => string;
}

export function wireBase(options: BaseOptions) {
  const { projectRoot, verbose, output, tools } = options;
  const logger = output ?? createOutput(verbose);
  const environment = new EnvironmentAdapter(options.environment ?? process.env);
  const location = hostLocationOf((name) => environment.get(name));
  const userConfigDir = () => userConfigDirOf(location.env, location.home());
  const storage = wireStorage(options, logger, userConfigDir);
  const remote = wireRemote(options, { logger, fs: storage.fs, environment, userConfigDir });
  const host = wireHost({ tools, fs: storage.fs, logger, location });
  // Built before every use case reading a shared-source claim: it needs only `fs`, `userConfigDir`.
  const { userSourceReferences } = wireMachineClaims(storage.fs, userConfigDir);
  const serverPlugins = { hosts: host.pluginServerHosts, ledger: storage.serverPluginLedger };
  return {
    ...host,
    syncServerPlugins: new SyncServerPlugins(serverPlugins),
    removeServerPlugins: new RemoveServerPlugins(serverPlugins),
    heldServerPlugins: new HeldServerPlugins(storage.serverPluginLedger),
    ...remote,
    ...storage,
    location,
    userConfigDir,
    tools,
    projectRoot,
    logger,
    currentVersion: pkg.version,
    platform: new PlatformAdapter(),
    prompter: terminalPrompter(),
    userSourceReferences,
    catalogSwitch: options.catalogSwitch,
  };
}

export type Base = ReturnType<typeof wireBase>;

/** Whether a tool shares the file at a path with the person: one of its settings sections writes it. */
export function coOwnedIn(tools: RegisteredCatalog) {
  return (toolId: string, relativePath: string): boolean =>
    tools
      .profile(toolId)
      .settingsFiles()
      .some((section) => section.writes(relativePath));
}
