import { samePathSegment } from "../../../../shared/domain/paths.model.js";
import { compareSemver, isSemver } from "../../../../shared/domain/plugin/semver.js";
import {
  parseBuiltMarketplaceDir,
  parseBuiltMarketplaceDirAtAnyRoot,
  parseUserBuiltMarketplaceDir,
} from "./built-marketplace-location.js";
import type { MarketplaceSourceConflict } from "./marketplace-source-conflict.js";

export type MarketplaceSourceDrift =
  | {
      /** Refusing to overwrite is the rollback refusal: a lower version must never make the host follow it backward. */
      readonly kind: "version-behind";
      readonly registeredVersion: string;
      readonly requestedVersion: string;
    }
  | {
      /** The host still follows an older build of aidd's own shared source than this run requests. */
      readonly kind: "version-ahead";
      readonly registeredVersion: string;
      readonly requestedVersion: string;
    }
  | {
      readonly kind: "unmigrated-project-source";
    }
  | {
      /** Discovered from the registered path's segments alone; `projectRoot` lets a caller record that project's claim on the shared source. */
      readonly kind: "unmigrated-foreign-project-source";
      readonly projectRoot: string;
    };

/** Never a different-catalog conflict, so it carries no identity. */
export interface MarketplaceSourceDriftFound {
  readonly name: string;
  readonly registeredSource: string;
  readonly requestedSource: string;
  readonly location: string;
  readonly drift: MarketplaceSourceDrift;
}

/** Expected already `realpath`'d: this decides a migration story about aidd's own version, not a filesystem question. */
export interface MarketplaceSourceDriftContext {
  readonly userCacheRoot: string;
  readonly projectRoot: string;
  readonly marketplaceName: string;
  readonly target: string;
  /** Passed in because a domain reads no process state. */
  readonly platform: string;
}

/** `undefined` when the path is neither shape, which `marketplaceSourceConflict` then decides. A non-semver version segment is never compared, so a corrupted path decides no drift. */
export function marketplaceSourceDrift(
  registeredSource: string,
  requestedSource: string,
  context: MarketplaceSourceDriftContext
): MarketplaceSourceDrift | undefined {
  const { userCacheRoot, platform } = context;
  const isOurs = ownedBy(context);
  const requested = parseUserBuiltMarketplaceDir(userCacheRoot, requestedSource, platform);
  if (requested === undefined || !isOurs(requested)) return undefined;
  const shared = parseUserBuiltMarketplaceDir(userCacheRoot, registeredSource, platform);
  if (shared !== undefined)
    return isOurs(shared) ? versionDrift(shared.version, requested.version) : undefined;
  return unmigratedSource(registeredSource, context);
}

function ownedBy(context: MarketplaceSourceDriftContext) {
  return (location: { readonly marketplaceName: string; readonly target: string }): boolean =>
    samePathSegment(location.marketplaceName, context.marketplaceName, context.platform) &&
    samePathSegment(location.target, context.target, context.platform);
}

/** A source still under a project's own cache: this project's, or another project's. */
function unmigratedSource(
  registeredSource: string,
  context: MarketplaceSourceDriftContext
): MarketplaceSourceDrift | undefined {
  const { projectRoot, platform } = context;
  const isOurs = ownedBy(context);
  const project = parseBuiltMarketplaceDir(projectRoot, registeredSource, platform);
  if (project !== undefined && isOurs(project)) return { kind: "unmigrated-project-source" };
  const foreign = parseBuiltMarketplaceDirAtAnyRoot(registeredSource, platform);
  if (
    foreign !== undefined &&
    isOurs(foreign) &&
    !samePathSegment(foreign.projectRoot, projectRoot, platform)
  )
    return { kind: "unmigrated-foreign-project-source", projectRoot: foreign.projectRoot };
  return undefined;
}

/** A version that is not semver is never ordered, so it is no drift. */
function versionDrift(
  registeredVersion: string,
  requestedVersion: string
): MarketplaceSourceDrift | undefined {
  if (!isSemver(registeredVersion) || !isSemver(requestedVersion)) return undefined;
  const order = compareSemver(registeredVersion, requestedVersion);
  if (order === 0) return undefined;
  const kind = order > 0 ? "version-behind" : "version-ahead";
  return { kind, registeredVersion, requestedVersion };
}

export interface NewerBuildFollowed {
  readonly registeredVersion: string;
  readonly requestedVersion: string;
}

/** Whether a registration may go on: proceed, or skip because the host follows a newer build. */
export type DriftVerdict =
  | { readonly outcome: "proceed"; readonly evidence: MarketplaceSourceDrift }
  | { readonly outcome: "skip"; readonly reason: NewerBuildFollowed };

/** A newer build is never written backward, so it is skipped; an older build or a pre-migration source is moved forward. */
export function judgeDrift(drift: MarketplaceSourceDrift): DriftVerdict {
  if (drift.kind !== "version-behind") return { outcome: "proceed", evidence: drift };
  const { registeredVersion, requestedVersion } = drift;
  return { outcome: "skip", reason: { registeredVersion, requestedVersion } };
}

export type HostMarketplaceSourceCheck =
  | MarketplaceSourceConflict
  | MarketplaceSourceDriftFound
  | undefined;

/** `drift` is the one field `MarketplaceSourceConflict` lacks, so its presence alone discriminates. */
export function isDriftFound(
  check: HostMarketplaceSourceCheck
): check is MarketplaceSourceDriftFound {
  return check !== undefined && "drift" in check;
}
