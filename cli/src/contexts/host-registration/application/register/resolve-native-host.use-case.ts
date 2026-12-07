import type { ToolId } from "../../../../shared/domain/tool.js";
import type { NativeHostCatalog } from "../../contract/native-registration-spec.js";
import type { HostActions } from "../../ports/host-actions.js";
import type { HostPorts } from "../../ports/host-ports.js";
import type { CatalogProbeTool, NativeHostTool } from "../../ports/host-tool.js";
import type { ToolHosts } from "./registration-run.js";

export interface NativeHost {
  readonly profile: NativeHostTool & CatalogProbeTool;
  readonly binary: string;
  readonly activator: HostActions;
  readonly hosts: ToolHosts;
}

export class ResolveNativeHost {
  constructor(
    private readonly ports: HostPorts,
    private readonly tools: NativeHostCatalog
  ) {}

  execute(toolId: ToolId): NativeHost | undefined {
    const profile = this.tools.aiProfileIfAny(toolId);
    const binary = profile?.nativeActivation()?.hostBinary();
    const activator = binary === undefined ? undefined : this.ports.activator(binary);
    if (profile === null || binary === undefined || activator === undefined) return undefined;
    const hosts = {
      marketplaceRegistry: this.ports.marketplaceRegistry(profile.toolId),
      pluginRegistry: this.ports.pluginRegistry(profile.toolId),
      sources: this.ports.sources(profile.toolId),
    };
    return { profile, binary, activator, hosts };
  }
}
