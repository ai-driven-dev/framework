import { AiddError } from "../../../shared/domain/shared.error.js";

/** A project's local alias diverging from the declared name is not this, and is never refused. */
export class MarketplaceSourceConflictError extends AiddError {
  readonly code = "marketplace-source-conflict";
  constructor(readonly detail: string) {
    super();
  }
}

/** A profile's native-registration section contradicts itself; refused when the profile loads. */
export class NativeRegistrationConfigError extends AiddError {
  readonly code = "native-registration-config";
  constructor(readonly detail: string) {
    super();
  }
}

export class NativePluginCliError extends AiddError {
  readonly code = "native-plugin-cli";
  constructor(readonly detail: string) {
    super();
  }
}

/** Registering nothing beats keying by the local alias: a guess would claim a `hostName` the host was never asked to hold. */
export class UnreadableBuiltCatalogError extends AiddError {
  readonly code = "unreadable-built-catalog";
  constructor(readonly path: string) {
    super();
  }
}

/** `detail` is also the `message`: a clean reports each refusal by its message. */
export class RegistrationRefusedError extends AiddError {
  readonly code = "registration-refused";
  constructor(readonly detail: string) {
    super();
    this.message = detail;
  }
}
