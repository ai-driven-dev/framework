import type { HintedMessage } from "../../../shared/domain/describe-error.js";
import type { Scope } from "../../../shared/domain/scope.js";
import type { ToolId } from "../../../shared/domain/tool.js";

export interface SyncSettingsRequest {
  projectRoot: string;
  /** Narrows settings sync and native activation alike; every installed tool when absent. */
  toolIds?: readonly ToolId[];
  /** Only `sync` sets it; every other caller reads an empty registry as found, not repopulated. */
  recreateFrameworkIfMissing?: boolean;
  /** `"user"` also writes nothing under `projectRoot`, so `syncTool` is skipped. */
  scope?: Scope;
  /** Absent, every registered one; a name matching nothing resolves to zero, never to every one. */
  marketplaceNames?: readonly string[];
  /** A machine-scope install records no self-loaded plugin: `setup --global --plugins` asks. */
  enablePlugins?: readonly string[];
}

export interface SyncSettingsResult {
  /** Tools whose own CLI ran, whether or not every step inside it succeeded. */
  activated: readonly ToolId[];
  /** A tool's CLI can run (`activated`) and register nothing; counts any host catalogue. */
  registered: readonly ToolId[];
  /** As this run confirmed them; a refused, untouched or unreached tool is absent. */
  enabled: ReadonlyMap<ToolId, readonly string[]>;
  /** Nothing of theirs ran, so the settings this pass wrote will not load until it has. */
  binaryMissing: readonly { toolId: ToolId; binary: string }[];
  warnings: readonly (string | HintedMessage)[];
  /** Returned, not thrown: whether the command fails stays the caller's decision. */
  errors: readonly { scope: string; error: unknown }[];
  /** Decided where the errors are produced, so a command only prints it and exits on it. */
  failed: boolean;
}
