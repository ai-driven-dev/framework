import {
  CatalogTagMissingError,
  ReleaseBuiltOnOlderHistoryError,
  UntaggedStableTipError,
} from "../../contract/distribution.error.js";
import type {
  AdvanceStableCatalogRequest,
  AdvanceStableCatalogResult,
} from "../../contract/publish/advance-stable-catalog.js";
import { releaseTagName, stableBranchName } from "../../domain/publish/catalog-refs.js";
import { advanceDecision } from "../../domain/publish/publication-decision.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";

/** Serves a tagged release on the stable branch of its tool: the branch gets the tag's own commit,
 * so what was proven at the tag holds for the branch, and never moves back to an older release. */
export class AdvanceStableCatalog {
  constructor(private readonly remote: CatalogRemote) {}

  async execute(request: AdvanceStableCatalogRequest): Promise<AdvanceStableCatalogResult> {
    const { remote, tool, version } = request;
    const tag = releaseTagName(tool, version);
    const branch = stableBranchName(tool);
    return this.remote.session(remote, async (session) => {
      const refs = await session.readRefs({ branch, tag });
      const decision = advanceDecision({ tool, refs, version });
      switch (decision.kind) {
        case "tag-missing":
          throw new CatalogTagMissingError(tag);
        case "untagged-tip":
          throw new UntaggedStableTipError(branch);
        case "built-on-older-history":
          throw new ReleaseBuiltOnOlderHistoryError(tag, branch);
        case "current":
          return { outcome: "current" };
        case "stale":
          return { outcome: "stale" };
        case "advance":
          await session.pushRef({
            commit: decision.commit,
            ref: `refs/heads/${branch}`,
            mode: "fast-forward",
          });
          return { outcome: "advanced" };
      }
    });
  }
}
