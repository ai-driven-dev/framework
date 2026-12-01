import type { AiToolId } from "../../../../shared/domain/tool.js";
import type {
  InspectedHost,
  InspectedMarketplace,
  InspectHostRegistrationRequest,
} from "../../contract/inspect-host-registration-request.js";
import type { NativeHostCatalog } from "../../contract/native-registration-spec.js";
import type { HostMarketplaceSourceCheck } from "../../domain/source/marketplace-source-drift.js";
import type { CatalogIdentityReader } from "../../ports/catalog-identity-reader.js";
import type { HostPorts } from "../../ports/host-ports.js";
import type { CheckMarketplaceSource } from "../check-marketplace-source.use-case.js";
import { sourceFinding } from "./host-registration-findings.js";
import type { HostRegistrationFinding } from "./inspect-host-registration-result.js";

/**
 * Inspects the registry of hosts that keep one, or the effective source of hosts that list it.
 */
export class InspectHostMarketplaceSources {
  constructor(
    private readonly identities: CatalogIdentityReader,
    private readonly source: Pick<CheckMarketplaceSource, "execute">,
    private readonly hostPorts: Pick<HostPorts, "marketplaceRegistry" | "sources">,
    private readonly platform: string,
    private readonly tools: NativeHostCatalog
  ) {}

  async execute(command: InspectHostRegistrationRequest): Promise<HostRegistrationFinding[]> {
    const findings: HostRegistrationFinding[] = [];
    for (const host of command.hosts) findings.push(...(await this.inspectHost(command, host)));
    return findings;
  }

  private async inspectHost(
    command: InspectHostRegistrationRequest,
    host: InspectedHost
  ): Promise<HostRegistrationFinding[]> {
    const { tool } = host;
    if (host.marketplaces.length === 0) return [];
    const sourceHost = await this.sourceHost(tool, command.projectRoot);
    if (sourceHost === undefined) return [];
    const findings: HostRegistrationFinding[] = [];
    for (const marketplace of host.marketplaces) {
      const check = await this.checkSource({ command, tool, sourceHost }, marketplace);
      if (check !== undefined) findings.push(sourceFinding(tool, check));
    }
    return findings;
  }

  private async sourceHost(tool: AiToolId, projectRoot: string): Promise<SourceHost | undefined> {
    const profile = this.tools.aiProfile(tool);
    if (profile.nativeActivation()?.keepsMarketplaceRegistry() === true) {
      const reader = this.hostPorts.marketplaceRegistry(tool);
      return reader === undefined ? undefined : { tool: profile, reader };
    }
    const sources = this.hostPorts.sources(tool);
    if (sources === undefined) return undefined;
    return { tool: profile, effective: await sources.read(projectRoot) };
  }

  // Keyed by the catalog's own declared name, never `marketplace.name` (aidd's local alias): a
  // host's registry only ever holds an entry under the name its own catalog declares. The
  // drift context goes to every entry whatever its recorded `scope`, since an unmigrated
  // project-scope registration is exactly the case it decides.
  private async checkSource(
    scene: {
      readonly command: InspectHostRegistrationRequest;
      readonly tool: AiToolId;
      readonly sourceHost: SourceHost;
    },
    marketplace: InspectedMarketplace
  ): Promise<HostMarketplaceSourceCheck | undefined> {
    const { command, tool, sourceHost } = scene;
    const { identities, platform } = this;
    const requestedIdentity = await identities.read(sourceHost.tool, marketplace.builtDir);
    if (requestedIdentity === undefined) return undefined;
    return this.source.execute(sourceHost, {
      requestedSource: marketplace.builtDir,
      requestedIdentity,
      driftContext: {
        userCacheRoot: command.userCacheRoot,
        projectRoot: command.projectRoot,
        marketplaceName: marketplace.name,
        target: tool,
        platform,
      },
    });
  }
}

type SourceHost = Parameters<CheckMarketplaceSource["execute"]>[0];
