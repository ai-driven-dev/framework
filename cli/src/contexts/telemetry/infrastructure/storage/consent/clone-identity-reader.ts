import { stat } from "node:fs/promises";
import { type CloneIdentity, identityFromStat } from "../../../domain/consent/clone-identity.js";
import { isAbsent } from "../../reading/text-file.js";

/** What the directory at a path is now: see `readCloneIdentity`. */
export type CloneIdentityReader = (path: string) => Promise<CloneIdentity | "unidentified" | null>;

/** `unidentified` for anything the platform gives no identity or cannot look at; such a directory is not known to be gone, so it never fails a run. Asked of the real path, in `bigint` so a Windows file index is not rounded. */
export const readCloneIdentity: CloneIdentityReader = async (path) => {
  try {
    return identityFromStat(path, await stat(path, { bigint: true }));
  } catch (error) {
    if (isAbsent(error)) return null;
    return "unidentified";
  }
};
