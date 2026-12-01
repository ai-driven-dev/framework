import type { FileReader } from "../../../shared/ports/file-reader.js";
import type { NativeMarketplaceSource } from "../domain/record/native-marketplace-source.js";
import type { NativeMarketplaceSourceReading } from "../domain/record/native-marketplace-source-reading.js";
import {
  type MarketplaceCatalogIdentity,
  marketplaceSourceConflict,
} from "../domain/source/marketplace-source-conflict.js";
import type { MarketplaceSourceDrift } from "../domain/source/marketplace-source-drift.js";
import {
  type HostMarketplaceSourceCheck,
  type MarketplaceSourceDriftContext,
  type MarketplaceSourceDriftFound,
  marketplaceSourceDrift,
} from "../domain/source/marketplace-source-drift.js";
import type { CatalogIdentityReader } from "../ports/catalog-identity-reader.js";
import type { HostMarketplaceRegistry } from "../ports/host-marketplace-registry.js";
import type { CatalogProbeTool } from "../ports/host-tool.js";

type MarketplaceSourceHost = { readonly tool: CatalogProbeTool } & (
  | { readonly reader: HostMarketplaceRegistry }
  | { readonly effective: NativeMarketplaceSourceReading }
);

interface CheckMarketplaceSourceRequest {
  readonly requestedSource: string;
  readonly requestedIdentity: MarketplaceCatalogIdentity;
  /** Decides version or migration drift before checking whether the catalog differs. */
  readonly driftContext?: MarketplaceSourceDriftContext;
}

/** `fs.realpath`, falling back to the path itself when it cannot resolve: a dead registration must
 * not cost every other comparison its answer. */
export async function resolvedOrSelf(fs: FileReader, path: string): Promise<string> {
  return (await fs.realpathIfResolvable(path)) ?? path;
}

/** An effective listing proves a local path only when the root names the same directory. */
export async function resolvedLocalMarketplaceSource(
  fs: FileReader,
  source: NativeMarketplaceSource
): Promise<string | undefined> {
  if (source.kind === "registry") return resolvedOrSelf(fs, source.source);
  if (source.sourceType !== "local") return undefined;
  const [path, root] = await Promise.all([
    resolvedOrSelf(fs, source.source),
    resolvedOrSelf(fs, source.root),
  ]);
  return path === root ? path : undefined;
}

/**
 * Inspects the source held by a host for the catalog this run requests. An effective listing
 * establishes drift between shared build versions. A registry also supports migration and
 * different-catalog checks. Both read by the catalog's own name, because its local alias was never
 * registered with the host.
 *
 * Reads the registry fresh on every call, so a caller iterating several marketplaces asks once per
 * marketplace. Every path is resolved through `fs.realpath` before the drift decision compares
 * them: the drift parsers compare spelling, not identity, so a `userConfigDir()` reached through a
 * symlink (`/var` → `/private/var` on macOS) would fail every containment check silently.
 */
export class CheckMarketplaceSource {
  constructor(
    private readonly fs: FileReader,
    private readonly identities: CatalogIdentityReader
  ) {}

  async execute(
    host: MarketplaceSourceHost,
    request: CheckMarketplaceSourceRequest
  ): Promise<HostMarketplaceSourceCheck> {
    if ("effective" in host) return this.effectiveDrift(host.effective, request);

    const { tool, reader } = host;
    const { requestedSource, requestedIdentity } = request;
    const reading = await reader.read();
    const registeredSource = reading.entries?.get(requestedIdentity.name);
    if (registeredSource === undefined) return undefined;
    const finding = await this.driftFinding(
      { registeredSource, location: reading.location },
      request
    );
    if (finding !== undefined) return finding;
    const registeredIdentity = await this.identities.read(tool, registeredSource);
    return marketplaceSourceConflict(reading, requestedIdentity.name, {
      requestedSource,
      registeredIdentity,
      requestedIdentity,
    });
  }

  private async effectiveDrift(
    { entries, location }: NativeMarketplaceSourceReading,
    request: CheckMarketplaceSourceRequest
  ): Promise<MarketplaceSourceDriftFound | undefined> {
    const observed = entries?.get(request.requestedIdentity.name);
    if (!observed) return undefined;
    const registeredSource = await resolvedLocalMarketplaceSource(this.fs, observed);
    if (registeredSource === undefined) return undefined;
    const finding = await this.driftFinding({ registeredSource, location }, request);
    return finding !== undefined && "registeredVersion" in finding.drift ? finding : undefined;
  }

  private async driftFinding(
    {
      registeredSource,
      location,
    }: { readonly registeredSource: string; readonly location: string },
    { requestedSource, requestedIdentity, driftContext }: CheckMarketplaceSourceRequest
  ): Promise<MarketplaceSourceDriftFound | undefined> {
    if (driftContext === undefined) return undefined;
    const drift = await resolvedDrift(this.fs, { registeredSource, requestedSource }, driftContext);
    if (drift === undefined) return undefined;
    return { name: requestedIdentity.name, registeredSource, location, requestedSource, drift };
  }
}

/** The drift between two sources, each path resolved first: the drift parsers compare spelling. */
export async function resolvedDrift(
  fs: FileReader,
  sources: { readonly registeredSource: string; readonly requestedSource: string },
  context: MarketplaceSourceDriftContext
): Promise<MarketplaceSourceDrift | undefined> {
  const { registeredSource, requestedSource } = sources;
  const [resolvedRegistered, resolvedRequested, resolvedUserCacheRoot, resolvedProjectRoot] =
    await Promise.all([
      resolvedOrSelf(fs, registeredSource),
      resolvedOrSelf(fs, requestedSource),
      resolvedOrSelf(fs, context.userCacheRoot),
      resolvedOrSelf(fs, context.projectRoot),
    ]);
  return marketplaceSourceDrift(resolvedRegistered, resolvedRequested, {
    ...context,
    userCacheRoot: resolvedUserCacheRoot,
    projectRoot: resolvedProjectRoot,
  });
}
