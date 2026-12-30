import { compareSemver } from "../../../../shared/domain/plugin/semver.js";
import type { CatalogVariant } from "../../contract/marketplace.js";
import { assertReleaseVersion, isReleaseVersion } from "../../contract/publish/release-version.js";

/** What a remote holds for one release: the commit a version tag names and the tree it carries. */
export interface ReleaseTagState {
  readonly commit: string;
  readonly tree: string;
  /** The commit it was built on; none for a root commit. */
  readonly parent?: string;
}

/** The stable branch's tip and the tag names that sit on it. */
export interface StableTip {
  readonly commit: string;
  readonly tags: readonly string[];
}

export interface CatalogRefs {
  readonly stable?: StableTip;
  readonly release?: ReleaseTagState;
}

/** The name of the stable branch of a catalog and the prefix of its tags: a variant has its own, never nested under the default one's. */
export function catalogChannel(tool: string, variant?: CatalogVariant): string {
  return variant === undefined ? tool : `${tool}-${variant}`;
}

export function releaseTagName(channel: string, version: string): string {
  assertReleaseVersion(version);
  return `${channel}-${version}`;
}

export function isNewerRelease(version: string, than: string): boolean {
  return compareSemver(version, than) > 0;
}

/** The version the stable tip carries: that of its one release tag. A tip with none, or with
 * several, serves no single release and is read as carrying none. */
export function stableVersionOf(channel: string, refs: CatalogRefs): string | undefined {
  if (refs.stable === undefined) return undefined;
  const prefix = `${channel}-`;
  const versions = refs.stable.tags
    .filter((tag) => tag.startsWith(prefix))
    .map((tag) => tag.slice(prefix.length))
    .filter(isReleaseVersion);
  return versions.length === 1 ? versions[0] : undefined;
}
