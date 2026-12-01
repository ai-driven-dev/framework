import { ComponentReleaseTagError } from "../contract/distribution.error.js";
import { type FrameworkSource, remoteFrameworkSource } from "../contract/framework-source.js";
import { isComponentReleaseTag } from "../domain/root-release.js";
import type { ListMarketplaceReleases } from "./list-marketplace-releases.use-case.js";

/** A repository source naming no release takes the newest one, or its tip when none exists. One
 * naming a component tag is refused; any other source is already settled. */
export class PinNewestFrameworkSource {
  constructor(private readonly releases: Pick<ListMarketplaceReleases, "execute">) {}

  async execute(source: FrameworkSource): Promise<FrameworkSource> {
    if (source.kind !== "github") return source;
    if (source.ref !== undefined) {
      if (isComponentReleaseTag(source.ref)) throw new ComponentReleaseTagError(source.ref);
      return source;
    }
    const [newest] = await this.releases.execute(source.repo);
    return remoteFrameworkSource(source.repo, newest);
  }
}
