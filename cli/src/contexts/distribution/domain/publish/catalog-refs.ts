import { compareSemver } from "../../../../shared/domain/plugin/semver.js";
import { InvalidReleaseVersionError } from "../../contract/distribution.error.js";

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

const RELEASE_VERSION = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;

export function assertReleaseVersion(version: string): void {
  if (!RELEASE_VERSION.test(version)) throw new InvalidReleaseVersionError(version);
}

export function releaseTagName(tool: string, version: string): string {
  assertReleaseVersion(version);
  return `${tool}-${version}`;
}

/** The branch a tool's stable release is served on carries the tool's own name. */
export function stableBranchName(tool: string): string {
  return tool;
}

export function isNewerRelease(version: string, than: string): boolean {
  return compareSemver(version, than) > 0;
}

/** The version the stable tip carries: that of its one release tag. A tip with none, or with
 * several, serves no single release and is read as carrying none. */
export function stableVersionOf(tool: string, refs: CatalogRefs): string | undefined {
  if (refs.stable === undefined) return undefined;
  const prefix = `${tool}-`;
  const versions = refs.stable.tags
    .filter((tag) => tag.startsWith(prefix))
    .map((tag) => tag.slice(prefix.length))
    .filter((version) => RELEASE_VERSION.test(version));
  return versions.length === 1 ? versions[0] : undefined;
}
