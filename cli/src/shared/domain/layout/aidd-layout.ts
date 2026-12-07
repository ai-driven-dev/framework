import { join } from "node:path";

export const AIDD_DIR = ".aidd";
/** Named once: a second spelling lets the writer and the cleaner drift apart. */
export const AIDD_MARKETPLACES_FILENAME = "marketplaces.json";
/** Named once: the adapter that writes it and the machine-scope `clean` must agree on the file. */
export const USER_SOURCE_REFERENCES_FILENAME = "references.json";
/** The built cache as segments, for a reader that must not depend on the host separator. */
export const BUILT_CACHE_SEGMENTS = [AIDD_DIR, "cache", "built"] as const;
export const BUILT_CACHE_SUBDIR = join(...BUILT_CACHE_SEGMENTS);

export function builtMarketplaceRoot(projectRoot: string, marketplaceName: string): string {
  return join(projectRoot, BUILT_CACHE_SUBDIR, marketplaceName);
}

export function builtMarketplaceDir(
  projectRoot: string,
  marketplaceName: string,
  target: string
): string {
  return join(builtMarketplaceRoot(projectRoot, marketplaceName), target);
}

/** `clean --scope user`'s whole-source purge target, named once beside the version-scoped path. */
export function userBuiltCacheRoot(userConfigDir: string): string {
  return join(userConfigDir, "cache", "built");
}

/** The CLI version precedes the marketplace name: one `rm -rf` purges a version, none is shared. */
export function userBuiltMarketplaceDir({
  userConfigDir,
  cliVersion,
  marketplaceName,
  target,
}: {
  userConfigDir: string;
  cliVersion: string;
  marketplaceName: string;
  target: string;
}): string {
  return join(userBuiltCacheRoot(userConfigDir), cliVersion, marketplaceName, target);
}
