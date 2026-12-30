import { stat } from "node:fs/promises";
import { type CloneIdentity, identityFromStat } from "../../../domain/consent/clone-identity.js";
import { isAbsent } from "../../reading/text-file.js";

/** What the directory at a path is now: see `readCloneIdentity`. */
export type CloneIdentityReader = (path: string) => Promise<CloneIdentity | "unidentified" | null>;

/** `unidentified`: no identity, or it cannot be looked at; not known gone, it never fails a run. */
/** In `bigint`, so a Windows file index is exact. */
export const readCloneIdentity: CloneIdentityReader = async (path) => {
  try {
    return identityFromStat(path, await stat(path, { bigint: true }));
  } catch (error) {
    if (isAbsent(error)) return null;
    return "unidentified";
  }
};
