import { join } from "node:path";

export const AIDD_DIR = ".aidd";
/** Named once: a second spelling is how the adapter that writes it and the clean that removes it drift apart. */
export const AIDD_MARKETPLACES_FILENAME = "marketplaces.json";
/** Named once for the same reason: one adapter writes it and a machine-scope `clean` purges it. */
export const USER_SOURCE_REFERENCES_FILENAME = "references.json";
export const BUILT_CACHE_SUBDIR = join(AIDD_DIR, "cache", "built");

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

/** `clean --scope user`'s whole-source purge target, named once so the version-scoped path and the root holding every version cannot drift apart. */
export function userBuiltCacheRoot(userConfigDir: string): string {
  return join(userConfigDir, "cache", "built");
}

/** The CLI version sits before the marketplace name, so purging one version is a single `rm -rf` and two projects on two CLI versions never share a directory. */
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
