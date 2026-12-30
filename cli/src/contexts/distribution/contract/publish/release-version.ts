import { InvalidReleaseVersionError } from "../distribution.error.js";

const RELEASE_VERSION = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;

export function isReleaseVersion(version: string): boolean {
  return RELEASE_VERSION.test(version);
}

export function assertReleaseVersion(version: string): void {
  if (!isReleaseVersion(version)) throw new InvalidReleaseVersionError(version);
}
