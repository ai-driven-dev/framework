import type { HintedMessage } from "../../../shared/domain/describe-error.js";
import type { Scope } from "../../../shared/domain/scope.js";
import type { ToolId } from "../../../shared/domain/tool.js";

export interface SyncSettingsRequest {
  projectRoot: string;
  toolIds?: readonly ToolId[];
  /** Only `sync` sets it, so every other caller reads an empty registry as found rather than repopulating it. */
  recreateFrameworkIfMissing?: boolean;
  /** `"user"` also writes nothing under `projectRoot`, so `syncTool` is skipped. */
  scope?: Scope;
  /** A name matching nothing resolves to zero marketplaces, never a fallback to every one. */
  marketplaceNames?: readonly string[];
  /** A machine-scope install records no plugin a host loads by itself, so `setup --global --plugins` asks for them here. */
  enablePlugins?: readonly string[];
}

export interface SyncSettingsResult {
  activated: readonly ToolId[];
  /** A tool's CLI can run (`activated`) and register nothing; it counts any catalogue the host claimed this run, not the framework's alone. */
  registered: readonly ToolId[];
  enabled: ReadonlyMap<ToolId, readonly string[]>;
  /** Nothing of theirs ran, so the settings this pass wrote will not load until it has. */
  binaryMissing: readonly { toolId: ToolId; binary: string }[];
  warnings: readonly (string | HintedMessage)[];
  /** Returned rather than thrown, so whether the whole command fails stays the caller's decision. */
  errors: readonly { scope: string; error: unknown }[];
  /** Decided where the errors are produced, so a command only prints it and exits on it. */
  failed: boolean;
}
