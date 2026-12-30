import { InvalidMarketplaceNameError } from "../../../shared/domain/shared.error.js";

export const FRAMEWORK_MARKETPLACE_NAME = "aidd-framework";
/** Where the release publishes every tool's hosted catalogs, one branch and tag family each. */
export const HOSTED_CATALOG_REMOTE = "https://github.com/ai-driven-dev/marketplaces.git";
/** The hosted model variant of a tool's catalog: the suffix of its branch and tag family. */
export const CATALOG_VARIANT = "models";
export type CatalogVariant = typeof CATALOG_VARIANT;
export const STALE_MAX_DAYS_DEFAULT = 7;

export function assertNotReservedMarketplaceName(name: string): void {
  if (name === FRAMEWORK_MARKETPLACE_NAME) {
    throw new InvalidMarketplaceNameError(
      `"${FRAMEWORK_MARKETPLACE_NAME}" is reserved for the framework auto-register entry`
    );
  }
}
