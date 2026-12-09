import { InputRequiredError } from "../../../../shared/domain/shared.error.js";
import {
  ConflictingIdentityFlagsError,
  InvalidIdentityError,
} from "../../contract/errors/telemetry.error.js";
import type { CheckIdentity } from "../identity/check-identity.use-case.js";

export interface CheckTelemetryOnRequest {
  readonly yes: boolean;
  readonly as?: string;
  readonly anonymous: boolean;
  /** Whether a person can be asked. */
  readonly interactive: boolean;
}

export class CheckTelemetryOn {
  constructor(private readonly checkIdentity: Pick<CheckIdentity, "execute">) {}

  execute({ yes, as, anonymous, interactive }: CheckTelemetryOnRequest): void {
    if (as !== undefined && anonymous) throw new ConflictingIdentityFlagsError();
    if (as !== undefined && this.checkIdentity.execute({ typed: as }).status === "refused") {
      throw new InvalidIdentityError();
    }
    if (!yes && !interactive) {
      throw new InputRequiredError(
        "Nothing to ask in a non-interactive run: pass --yes to turn measurement on."
      );
    }
  }
}
