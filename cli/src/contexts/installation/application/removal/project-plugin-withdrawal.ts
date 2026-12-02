import type { AiToolId, ToolId } from "../../../../shared/domain/tool.js";
import type { ScopeRecords, ToolRecord } from "../../contract/records/scope-records.js";
import type { RecordedPlugin } from "../../domain/plugins/recorded-plugin.js";
import type { NativeHostTool } from "../../ports/tool-sections.js";

/** A ref a machine claim holds on one tool. */
export interface ClaimedHostRef {
  readonly tool: AiToolId;
  readonly ref: string;
}

/** `Proof` is the host's own proof that a claimed ref is removable: installation only hands back what `proveClaimedRef` gave it. */
export interface ClaimedRefWithdrawal<Proof> {
  readonly proveClaimedRef: (
    registrations: ToolRecord,
    claim: ClaimedHostRef,
    projectRoot: string
  ) => Promise<Proof>;
  readonly uninstallProven: (proof: Proof) => Promise<void>;
}

/** What a removal asks of the record a plugin's ref sits in, the caller's to answer. */
export interface RecordedPluginRef extends ScopeRecords {
  /** The ref the record holds for the plugin, `undefined` when nothing was recorded for it. */
  recordedRef(registrations: ToolRecord | undefined, plugin: RecordedPlugin): string | undefined;
  /** The record without one ref, every other entry untouched. */
  withoutRef(registrations: ToolRecord, ref: string): ToolRecord;
}

/** The plugin a removal asks its host about, and where. */
export interface PluginHostReach {
  readonly tool: NativeHostTool;
  readonly plugin: RecordedPlugin;
  readonly projectRoot: string;
  readonly registrations: ToolRecord | undefined;
}

export interface ProjectPluginWithdrawalSteps extends RecordedPluginRef {
  /** Refuses, before anything is deleted, a plugin the host cannot let go. */
  assertSource(source: PluginHostReach & { readonly toolId: AiToolId }): Promise<void>;
  /** `undefined` when the plugin carries no marketplace, else whether the host confirmed. */
  withdraw(reach: PluginHostReach): Promise<boolean | undefined>;
  /** Whether a machine-wide claim of the machine still owns this ref of the tool. */
  isMachineOwned(toolId: AiToolId, ref: string): Promise<boolean>;
  detachNativeRefs(
    projectRoot: string,
    refsByTool: ReadonlyMap<ToolId, readonly string[]>
  ): Promise<void>;
  detachUserPlugin(toolId: AiToolId, name: string, projectRoot: string): Promise<void>;
}

/** A ref leaves the record once the host confirmed, or, for a machine-wide tool, once a machine claim owns it: only that claim could have let it go. */
export async function mayLetRefGo(
  asked: {
    readonly toolId: AiToolId;
    readonly tool: Pick<NativeHostTool, "pluginEnablementIsMachineGlobal">;
    readonly confirmed: boolean | undefined;
    readonly ref: string;
  },
  withdrawal: Pick<ProjectPluginWithdrawalSteps, "isMachineOwned">
): Promise<boolean> {
  return (
    asked.confirmed === true ||
    (asked.tool.pluginEnablementIsMachineGlobal() &&
      (await withdrawal.isMachineOwned(asked.toolId, asked.ref)))
  );
}
