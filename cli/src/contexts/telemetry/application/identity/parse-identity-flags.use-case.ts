import { IdentityOffWithIdentifierError } from "../../contract/errors/telemetry.error.js";
import type { ManageIdentityRequest } from "./manage-identity.use-case.js";

export interface ParseIdentityFlagsRequest {
  readonly off: boolean;
  readonly id: string | undefined;
}

/** An identifier given with `--off` is refused. */
export class ParseIdentityFlags {
  execute({ off, id }: ParseIdentityFlagsRequest): ManageIdentityRequest {
    if (off && id !== undefined) throw new IdentityOffWithIdentifierError();
    if (off) return { action: "off" };
    return id === undefined ? { action: "show" } : { action: "set", typed: id };
  }
}
