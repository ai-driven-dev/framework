import type { TokenProvider } from "../../contexts/auth/contract/token-provider.js";
import { FetchMarketplaceSource } from "../../contexts/distribution/application/fetch-marketplace-source.use-case.js";
import { ListMarketplaces } from "../../contexts/distribution/application/list-marketplaces.use-case.js";
import { LoadPluginDistribution } from "../../contexts/distribution/application/plugin-source/load-plugin-distribution.use-case.js";
import { AdvanceStableCatalog } from "../../contexts/distribution/application/publish/advance-stable-catalog.use-case.js";
import { LocateHostedVariant } from "../../contexts/distribution/application/publish/locate-hosted-variant.use-case.js";
import { TagCatalogRelease } from "../../contexts/distribution/application/publish/tag-catalog-release.use-case.js";
import { ListMarketplacesToRefresh } from "../../contexts/distribution/application/refresh/list-marketplaces-to-refresh.use-case.js";
import { RefreshMarketplace } from "../../contexts/distribution/application/refresh/refresh-marketplace.use-case.js";
import { RegisterFrameworkMarketplace } from "../../contexts/distribution/application/register-framework-marketplace.use-case.js";
import { ResolveMarketplace } from "../../contexts/distribution/application/resolve-marketplace.use-case.js";
import { GitCloner } from "../../contexts/distribution/infrastructure/git-cloner-adapter.js";
import { GitSourceFetcher } from "../../contexts/distribution/infrastructure/git-source-fetcher.js";
import { MarketplaceCacheAdapter } from "../../contexts/distribution/infrastructure/marketplace-cache-adapter.js";
import { MarketplaceRegistryAdapter } from "../../contexts/distribution/infrastructure/marketplace-registry-adapter.js";
import { MarketplaceTrustStoreAdapter } from "../../contexts/distribution/infrastructure/marketplace-trust-store-adapter.js";
import { NpmSourceFetcher } from "../../contexts/distribution/infrastructure/npm-source-fetcher.js";
import { PluginCatalogRepositoryAdapter } from "../../contexts/distribution/infrastructure/plugin-catalog-repository-adapter.js";
import {
  type ManifestProbe,
  PluginDistributionReaderAdapter,
} from "../../contexts/distribution/infrastructure/plugin-distribution-reader-adapter.js";
import { PluginFetcherAdapter } from "../../contexts/distribution/infrastructure/plugin-fetcher-adapter.js";
import { PnpmInstallerAdapter } from "../../contexts/distribution/infrastructure/pnpm-installer-adapter.js";
import { GitCatalogRemoteAdapter } from "../../contexts/distribution/infrastructure/publish/git-catalog-remote-adapter.js";
import type { MarketplaceCachePort } from "../../contexts/distribution/ports/marketplace-cache.js";
import type { MarketplaceRegistry } from "../../contexts/distribution/ports/marketplace-registry.js";
import type { MarketplaceTrustStore } from "../../contexts/distribution/ports/marketplace-trust-store.js";
import type { PluginCatalogRepository } from "../../contexts/distribution/ports/plugin-catalog-repository.js";
import type { PluginFetcher } from "../../contexts/distribution/ports/plugin-fetcher.js";
import type { RawCatalogFetcher } from "../../contexts/distribution/ports/raw-catalog-fetcher.js";
import type { RepositoryVisibility } from "../../contexts/distribution/ports/repository-visibility.js";
import type { LoadDistribution } from "../../contexts/installation/ports/plugin/load-plugin-distribution.js";
import { atomicWriteFile } from "../../shared/infrastructure/atomic-write.js";
import { makeTemporaryDirectory } from "../../shared/infrastructure/file-adapter.js";
import { GitHubAdapter } from "../../shared/infrastructure/github-adapter.js";
import type { HttpClient } from "../../shared/infrastructure/http-client.js";
import { PrivateStorageAdapter } from "../../shared/infrastructure/private-storage-adapter.js";
import type { FileReader } from "../../shared/ports/file-reader.js";
import type { FileWriter } from "../../shared/ports/file-writer.js";
import type { GitRunner } from "../../shared/ports/git-runner.js";
import type { Logger } from "../../shared/ports/logger.js";
import type { ReleaseLister } from "../../shared/ports/release-lister.js";
import { MACHINE_PRIVATE_STORAGE_HOST } from "../user-config-dir.js";

export interface DistributionWiringShared {
  fs: FileReader & FileWriter;
  http: HttpClient;
  tokenProvider: TokenProvider;
  git: GitRunner;
  logger: Logger;
  projectRoot: string;
  userConfigDir: () => string;
  manifestProbes: readonly ManifestProbe[];
}

export interface DistributionDeps {
  pluginCatalogRepository: PluginCatalogRepository;
  loadDistribution: LoadDistribution;
  marketplaceRegistry: MarketplaceRegistry;
  marketplaceTrustStore: MarketplaceTrustStore;
  releaseResolver: ReleaseLister & RepositoryVisibility;
  resolveMarketplaceUseCase: ResolveMarketplace;
  listMarketplaces: ListMarketplaces;
  marketplacesToRefresh: ListMarketplacesToRefresh;
  refreshMarketplaceUseCase: RefreshMarketplace;
  registerFrameworkMarketplace: RegisterFrameworkMarketplace;
  tagCatalogRelease: TagCatalogRelease;
  locateHostedVariant: LocateHostedVariant;
  advanceStableCatalog: AdvanceStableCatalog;
}

interface MarketplaceUseCaseInputs {
  shared: DistributionWiringShared;
  pluginFetcher: PluginFetcher;
  rawCatalogFetcher: RawCatalogFetcher;
  pluginCatalogRepository: PluginCatalogRepository;
  marketplaceRegistry: MarketplaceRegistry;
  marketplaceCache: MarketplaceCachePort;
}

type MarketplaceUseCases = Pick<
  DistributionDeps,
  | "resolveMarketplaceUseCase"
  | "listMarketplaces"
  | "marketplacesToRefresh"
  | "refreshMarketplaceUseCase"
  | "registerFrameworkMarketplace"
>;

function marketplaceUseCasesOf(inputs: MarketplaceUseCaseInputs): MarketplaceUseCases {
  const { shared, marketplaceRegistry } = inputs;
  const fetchMarketplaceSource = new FetchMarketplaceSource({
    pluginFetcher: inputs.pluginFetcher,
    rawCatalog: { fetcher: inputs.rawCatalogFetcher, fs: shared.fs },
    logger: shared.logger,
  });
  const resolveMarketplaceUseCase = new ResolveMarketplace(
    fetchMarketplaceSource,
    inputs.pluginCatalogRepository,
    shared.userConfigDir
  );
  const listMarketplaces = new ListMarketplaces(marketplaceRegistry);
  const refreshMarketplaceUseCase = new RefreshMarketplace({
    registry: marketplaceRegistry,
    resolveMarketplace: resolveMarketplaceUseCase,
    userConfigDir: shared.userConfigDir,
    logger: shared.logger,
    fs: shared.fs,
  });
  const marketplacesToRefresh = new ListMarketplacesToRefresh(
    marketplaceRegistry,
    inputs.marketplaceCache
  );
  const registerFrameworkMarketplace = new RegisterFrameworkMarketplace(marketplaceRegistry);
  return {
    resolveMarketplaceUseCase,
    listMarketplaces,
    marketplacesToRefresh,
    refreshMarketplaceUseCase,
    registerFrameworkMarketplace,
  };
}

function pluginFetcherOf(shared: DistributionWiringShared): PluginFetcher {
  return new PluginFetcherAdapter(
    shared.fs,
    new GitSourceFetcher(shared.fs, new GitCloner(shared.git), shared.tokenProvider),
    new NpmSourceFetcher(shared.fs, new PnpmInstallerAdapter())
  );
}

function publicationUseCasesOf(shared: DistributionWiringShared) {
  const catalogRemote = new GitCatalogRemoteAdapter(shared.git, makeTemporaryDirectory);
  return {
    tagCatalogRelease: new TagCatalogRelease(shared.fs, catalogRemote),
    advanceStableCatalog: new AdvanceStableCatalog(catalogRemote),
    locateHostedVariant: new LocateHostedVariant(catalogRemote),
  };
}

export function wireDistribution(shared: DistributionWiringShared): DistributionDeps {
  const pluginCatalogRepository = new PluginCatalogRepositoryAdapter(shared.fs);
  const marketplaceCache = new MarketplaceCacheAdapter(shared.projectRoot);
  const marketplaceRegistry = new MarketplaceRegistryAdapter(shared.userConfigDir, atomicWriteFile);
  const marketplaceTrustStore = new MarketplaceTrustStoreAdapter(
    new PrivateStorageAdapter(MACHINE_PRIVATE_STORAGE_HOST)
  );
  const pluginFetcher = pluginFetcherOf(shared);
  const loadPluginDistribution = new LoadPluginDistribution(
    pluginFetcher,
    new PluginDistributionReaderAdapter(shared.fs, shared.manifestProbes)
  );
  const github = new GitHubAdapter(shared.http, { tokenProvider: shared.tokenProvider });
  const releaseResolver = github;
  const rawCatalogFetcher = github;
  const useCases = marketplaceUseCasesOf({
    shared,
    pluginFetcher,
    rawCatalogFetcher,
    pluginCatalogRepository,
    marketplaceRegistry,
    marketplaceCache,
  });
  return {
    pluginCatalogRepository,
    loadDistribution: (source, cacheDir, options) =>
      loadPluginDistribution.execute({ source, cacheDir, ...options }),
    marketplaceRegistry,
    marketplaceTrustStore,
    releaseResolver,
    ...useCases,
    ...publicationUseCasesOf(shared),
  };
}
