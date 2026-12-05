import type { AiToolId } from "../../shared/domain/tool.js";

/** Writes the marketplace tree one tool's host reads, from the framework's sources. */
export interface MarketplaceBuild {
  build(request: {
    readonly tool: AiToolId;
    readonly sourceDir: string;
    readonly outDir: string;
  }): Promise<void>;
}
