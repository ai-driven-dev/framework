import { CATALOG_VARIANT, HOSTED_CATALOG_REMOTE } from "../../contract/marketplace.js";
import { catalogChannel, releaseTagName } from "../../domain/publish/catalog-refs.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";

/** Where a tool's hosted catalog with models sits for a release, or the tag it misses. */
export type HostedVariantLookup =
  | { readonly found: { readonly url: string; readonly ref: string } }
  | { readonly missing: string };

/** Asks the hosted remote for the variant tag of one release; a release whose variant failed to
 * publish has the default tag alone. An unreachable remote is thrown, never read as missing. */
export class LocateHostedVariant {
  constructor(private readonly remote: Pick<CatalogRemote, "holdsTag">) {}

  /** A `held` catalog at the expected URL and ref is found without asking the remote. */
  async execute(request: {
    readonly tool: string;
    readonly release: string;
    readonly held?: { readonly url: string; readonly ref: string } | undefined;
  }): Promise<HostedVariantLookup> {
    const ref = releaseTagName(catalogChannel(request.tool, CATALOG_VARIANT), request.release);
    const { held } = request;
    if (held?.url === HOSTED_CATALOG_REMOTE && held.ref === ref) return { found: held };
    return (await this.remote.holdsTag(HOSTED_CATALOG_REMOTE, ref))
      ? { found: { url: HOSTED_CATALOG_REMOTE, ref } }
      : { missing: ref };
  }
}
