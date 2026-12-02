import type { CloneIdentity } from "../domain/consent/clone-identity.js";
import type { CloneConsentReading, ConsentReading } from "../domain/telemetry-consent.js";

/** A clone's own word on whether it is measured. */
export interface ConsentSource {
  /** Shared by linked worktrees, committed nowhere. */
  read(root: string): Promise<ConsentReading>;
  /** A value only when the common git dir at its path is still that very directory: a clone made at the same path since is not that clone. */
  readClone(clone: CloneIdentity): Promise<CloneConsentReading>;
}
