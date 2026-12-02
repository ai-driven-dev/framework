import type {
  ClaimsView,
  RegistrationRecordView,
} from "../../../contexts/host-registration/contract/claims-view.js";
import type { RecordClaimRules } from "../../../contexts/machine-claims/contract/record-claim-rules.js";
import type { ToolId } from "../../../shared/domain/tool.js";

type RecordsRead = () => Promise<ReadonlyMap<ToolId, RegistrationRecordView>>;

/** Composition fills it from machine claims, so a sync run never carries them. */
export interface ClaimsSource extends Pick<RecordClaimRules, "claimedRefs"> {
  readonly machine: RecordsRead | undefined;
  /** As last saved, not the ones this run is changing. */
  readonly persistedProject: RecordsRead;
}

export function claimsViewOf(
  recorded: ReadonlyMap<ToolId, RegistrationRecordView>,
  toolId: ToolId,
  source: ClaimsSource
): ClaimsView {
  const { machine } = source;
  return {
    recorded: recorded.get(toolId),
    machine: async () => {
      const registrations = machine === undefined ? undefined : (await machine()).get(toolId);
      return registrations === undefined
        ? undefined
        : { ...registrations, claimedRefs: source.claimedRefs(registrations) };
    },
    machineKept: machine !== undefined,
    persistedProject: async () => (await source.persistedProject()).get(toolId),
  };
}
