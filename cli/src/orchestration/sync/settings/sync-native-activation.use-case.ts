import type { AiToolId, ToolId } from "../../../shared/domain/tool.js";
import type { SyncSettingsResult } from "./sync-settings.js";
import type { SyncSettings } from "./sync-settings.use-case.js";

export interface SyncNativeActivationRequest {
  readonly projectRoot: string;
  /** Omitted, every registered marketplace is re-driven. */
  readonly marketplaceNames?: readonly string[];
  /** Brings only what a host's own server holds up to the build; other tools are left alone. */
  readonly served?: readonly AiToolId[] | "all";
}

const NOTHING_SERVED: SyncSettingsResult = {
  activated: [],
  registered: [],
  enabled: new Map(),
  binaryMissing: [],
  warnings: [],
  errors: [],
  failed: false,
};

/** The shared marketplace is never recreated here: only `sync` repopulates an empty registry. */
export class SyncNativeActivation {
  constructor(
    private readonly syncSettings: Pick<SyncSettings, "execute">,
    private readonly servedTools: readonly ToolId[] = []
  ) {}

  execute(request: SyncNativeActivationRequest): Promise<SyncSettingsResult> {
    if (request.served !== undefined) return this.syncServed(request.projectRoot, request.served);
    return this.syncSettings.execute({
      projectRoot: request.projectRoot,
      marketplaceNames: request.marketplaceNames,
    });
  }

  private async syncServed(
    projectRoot: string,
    asked: readonly AiToolId[] | "all"
  ): Promise<SyncSettingsResult> {
    const toolIds = this.servedTools.filter((id) => asked === "all" || asked.some((t) => t === id));
    if (toolIds.length === 0) return NOTHING_SERVED;
    return this.syncSettings.execute({ projectRoot, scope: "user", toolIds });
  }
}
