import {
  CatalogTagMissingError,
  ReleaseBuiltOnOlderHistoryError,
  UntaggedStableTipError,
} from "../../contract/distribution.error.js";
import { releaseTagName, stableBranchName } from "../../domain/publish/catalog-refs.js";
import { advanceDecision } from "../../domain/publish/publication-decision.js";
import type { CatalogRemote } from "../../ports/catalog-remote.js";

export interface AdvanceStableCatalogRequest {
  readonly remote: string;
  /** The id of the tool: it names the tag family and the stable branch of its catalog. */
  readonly tool: string;
  readonly version: string;
}

export interface AdvanceStableCatalogResult {
  readonly outcome: "advanced" | "stale";
}

/** Serves a tagged release on the stable branch of its tool: the branch gets the tag's own commit,
 * so what was proven at the tag holds for the branch, and never moves back to an older release. */
export class AdvanceStableCatalog {
  constructor(private readonly remote: CatalogRemote) {}

  async execute(request: AdvanceStableCatalogRequest): Promise<AdvanceStableCatalogResult> {
    const { remote, tool, version } = request;
    const tag = releaseTagName(tool, version);
    const branch = stableBranchName(tool);
    try {
      const refs = await this.remote.readRefs({ remote, branch, tag });
      const decision = advanceDecision({ tool, refs, version });
      switch (decision.kind) {
        case "tag-missing":
          throw new CatalogTagMissingError(tag);
        case "untagged-tip":
          throw new UntaggedStableTipError(branch);
        case "built-on-older-history":
          throw new ReleaseBuiltOnOlderHistoryError(tag, branch);
        case "stale":
          return { outcome: "stale" };
        case "advance":
          await this.remote.pushRef({
            remote,
            commit: decision.commit,
            ref: `refs/heads/${branch}`,
            mode: "fast-forward",
          });
          return { outcome: "advanced" };
      }
    } finally {
      await this.remote.close();
    }
  }
}
