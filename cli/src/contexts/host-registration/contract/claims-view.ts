import type { HintedMessage } from "../../../shared/domain/describe-error.js";
export type RegistrationRecordView = Readonly<Record<string, unknown>>;

/** What the machine-wide record holds for a tool. Read when needed, never ahead of it. */
export type MachineRegistrationsView = RegistrationRecordView & {
  readonly claimedRefs: readonly string[];
};

/** A value, not a port: the context never reaches the records itself. */
export interface ClaimsView {
  /** The registrations this run's own record already holds for the tool. */
  readonly recorded: RegistrationRecordView | undefined;
  /** The machine-wide record, absent when it is empty or not kept. */
  readonly machine: () => Promise<MachineRegistrationsView | undefined>;
  /** Whether a machine-wide record is kept at all. */
  readonly machineKept: boolean;
  /** The project record as last saved. */
  readonly persistedProject: () => Promise<RegistrationRecordView | undefined>;
}

/** Machine-wide ownership facts this context may not read: the caller answers from the claims. */
export interface WithdrawalClaimsView {
  /** Whether a canonical machine claim owns `ref`. */
  readonly isMachineOwned: (ref: string) => Promise<boolean>;
  /** The warning that says why `ref` must stay enabled for another project, if it must. */
  readonly guardMessage: (
    binary: string,
    ref: string,
    alias: string
  ) => Promise<string | HintedMessage | undefined>;
  /** `<cacheRoot>/<relativeSegments>` once proven to sit inside `cacheRoot`, else `null`. */
  readonly resolveCacheCandidate: (
    cacheRoot: string,
    relativeSegments: string,
    label: string
  ) => Promise<string | null>;
}
