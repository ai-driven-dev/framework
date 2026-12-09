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

/** Registering nothing beats keying by the alias: a guess would claim an unheld `hostName`. */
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

/** A switch between catalogs whose removal loses plugin data, refused before any host call. */
export class CatalogSwitchRefusedError extends AiddError {
  readonly code = "catalog-switch-refused";
  constructor(
    readonly tool: string,
    readonly hostName: string,
    /** Where the catalog was to move, as the host would read it. */
    readonly to: string
  ) {
    super();
  }
}

/** The host's CLI is not on the PATH, so no install from its catalog can be proven with it. */
export class HostBinaryMissingError extends AiddError {
  readonly code = "host-binary-missing";
  constructor(readonly tool: string) {
    super();
  }
}

/** A plugin the host lists at another version than the catalog declares. */
export interface InstalledVersionMismatch {
  readonly ref: string;
  readonly expected: string;
  readonly listed: string;
}

/** The host installed from the catalog, but not what the catalog declares: refs it lists no
 * version of, and refs it lists at another one. */
export class CatalogInstallMismatchError extends AiddError {
  readonly code = "catalog-install-mismatch";
  constructor(
    readonly missing: readonly string[],
    readonly mismatched: readonly InstalledVersionMismatch[]
  ) {
    super();
  }
}
