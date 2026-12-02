import type { ToolId } from "../../../../shared/domain/tool.js";

/** A server holds plugins from anyone: this is the only proof a plugin is aidd's. */
export interface ServerPluginLedger {
  load(): Promise<Map<ToolId, readonly string[]>>;
  /** Saving none removes what was kept. */
  save(owned: ReadonlyMap<ToolId, readonly string[]>): Promise<void>;
}
