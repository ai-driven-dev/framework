import { HostedCatalogNameError } from "../../contract/distribution.error.js";
import { FRAMEWORK_MARKETPLACE_NAME } from "../../contract/marketplace.js";

/** A hosted catalog is named as the one the CLI registers locally, for every tool: a host names a
 * registration from the catalog, so a second name would give the same plugin two ids. */
export function assertHostedCatalogName(name: string | undefined): void {
  if (name !== FRAMEWORK_MARKETPLACE_NAME) throw new HostedCatalogNameError(name);
}
