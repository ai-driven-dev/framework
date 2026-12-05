import type { Scope } from "../../../shared/domain/scope.js";
import { AiddError } from "../../../shared/domain/shared.error.js";

export class InvalidMarketplaceScopeError extends AiddError {
  readonly code = "invalid-marketplace-scope";
  constructor(readonly scope: string) {
    super();
  }
}

// A cached catalog heals by re-fetch, a user-provided source only by hand.
export class MalformedMarketplaceCatalogError extends AiddError {
  readonly code = "malformed-marketplace-catalog";
  constructor(
    readonly path: string,
    readonly detail: string,
    readonly cached: boolean
  ) {
    super();
  }
}

export class MarketplaceAlreadyRegisteredError extends AiddError {
  readonly code = "marketplace-already-registered";
  constructor(readonly marketplace: string) {
    super();
  }
}

export class MarketplaceNotFoundError extends AiddError {
  readonly code = "marketplace-not-found";
  constructor(readonly marketplace: string) {
    super();
  }
}

/** What a refused clone tells the person to do next, by how the remote is reached. */
export type CredentialAdvice = "ssh-key" | "token";

export class PluginFetchError extends AiddError {
  readonly code = "plugin-fetch";
  constructor(
    readonly detail: string,
    readonly advice?: CredentialAdvice
  ) {
    super();
  }
}

export class PluginNotInMarketplaceError extends AiddError {
  readonly code = "plugin-not-in-marketplace";
  constructor(readonly plugin: string) {
    super();
  }
}

/** An unreadable registry file is never read as an empty one: `save()` reads this same list,
 * appends to it and writes the whole file back, so a silent empty read would delete the
 * marketplaces a person registered on the very next write. */
export class UnreadableMarketplaceRegistryError extends AiddError {
  readonly code = "unreadable-marketplace-registry";
  constructor(
    readonly path: string,
    readonly reason: string
  ) {
    super();
  }
}

/** Removing the framework marketplace by name: every project on the machine shares it, so only
 * a clean undoes it. `scope` is the scope the removal was asked at. */
export class SharedMarketplaceRemovalError extends AiddError {
  readonly code = "shared-marketplace-removal";
  constructor(
    readonly marketplace: string,
    readonly scope: Scope
  ) {
    super();
  }
}

/** A release-please component tag asked for as the framework release to install. */
export class ComponentReleaseTagError extends AiddError {
  readonly code = "component-release-tag";
  constructor(readonly ref: string) {
    super();
  }
}

/** A release version is `vMAJOR.MINOR.PATCH` and nothing else: no pre-release, no bare number. */
export class InvalidReleaseVersionError extends AiddError {
  readonly code = "invalid-release-version";
  constructor(readonly version: string) {
    super();
  }
}

/** A hosted catalog keeps one name for every tool, so a host never holds two plugin ids. */
export class HostedCatalogNameError extends AiddError {
  readonly code = "hosted-catalog-name";
  constructor(readonly found: string | undefined) {
    super();
  }
}

export class PluginVersionMissingError extends AiddError {
  readonly code = "plugin-version-missing";
  constructor(readonly plugin: string) {
    super();
  }
}

/** A version tag is immutable: the same tag with another tree is a different release. */
export class CatalogTagConflictError extends AiddError {
  readonly code = "catalog-tag-conflict";
  constructor(readonly tag: string) {
    super();
  }
}

export class CatalogTagMissingError extends AiddError {
  readonly code = "catalog-tag-missing";
  constructor(readonly tag: string) {
    super();
  }
}

/** The stable branch only ever sits on a release tag; one that does not is not served on. */
export class UntaggedStableTipError extends AiddError {
  readonly code = "untagged-stable-tip";
  constructor(readonly branch: string) {
    super();
  }
}

/** Another run moved or created the ref between this run's read and its push. */
export class CatalogRefRaceError extends AiddError {
  readonly code = "catalog-ref-race";
  constructor(readonly ref: string) {
    super();
  }
}

/** A fetch or a push that failed for a reason other than a lost race, credentials scrubbed. */
export class CatalogRemoteError extends AiddError {
  readonly code = "catalog-remote";
  constructor(readonly detail: string) {
    super();
  }
}

/** The tag was built on a stable history that is not the one the branch now serves: no retry of the
 * same advance can ever succeed. */
export class ReleaseBuiltOnOlderHistoryError extends AiddError {
  readonly code = "release-built-on-older-history";
  constructor(
    readonly tag: string,
    readonly branch: string
  ) {
    super();
  }
}
