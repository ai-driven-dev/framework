import { join } from "node:path";
import { AIDD_DIR } from "../../../shared/domain/layout/aidd-layout.js";
import {
  PLUGIN_ROOT_MARKETPLACE_RELATIVE,
  SOURCE_MARKETPLACE_RELATIVE,
} from "../../../shared/domain/plugin/canon-paths.js";

/** Where the catalog sits inside a fetched marketplace. */
export const MARKETPLACE_CATALOG_RELATIVE = SOURCE_MARKETPLACE_RELATIVE;

/** Tried in order; the first one present is the catalog. */
export const CATALOG_LOCATIONS = [
  { format: "plugin-root", relative: PLUGIN_ROOT_MARKETPLACE_RELATIVE },
  { format: "typed-source", relative: MARKETPLACE_CATALOG_RELATIVE },
] as const;

export const MARKETPLACE_CACHE_SUBDIR = join(AIDD_DIR, "cache", "marketplaces");

export function marketplaceCacheDir(projectRoot: string, marketplaceName: string): string {
  return join(projectRoot, MARKETPLACE_CACHE_SUBDIR, marketplaceName);
}

/** A user-scope source belongs to the machine, so a run from any directory writes nothing there. */
export function fetchedMarketplaceDir(
  marketplace: { readonly name: string; readonly scope: string },
  projectRoot: string,
  userConfigDir: string | undefined
): string {
  return marketplace.scope === "user" && userConfigDir !== undefined
    ? join(userConfigDir, "cache", "marketplaces", marketplace.name)
    : marketplaceCacheDir(projectRoot, marketplace.name);
}
