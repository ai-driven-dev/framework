import type { AiToolId } from "../../shared/domain/tool.js";

/** Writes the marketplace tree one tool's host reads, from the framework's sources. Without a
 * `provider` the build is the default one: no agent model is pinned. */
export interface MarketplaceBuild {
  build(request: {
    readonly tool: AiToolId;
    readonly sourceDir: string;
    readonly outDir: string;
    /** Pins each agent of a tiered role to that provider's model at the tool. */
    readonly provider?: string;
  }): Promise<void>;
}
