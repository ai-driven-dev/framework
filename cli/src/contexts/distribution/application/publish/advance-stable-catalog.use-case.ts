import {
  CatalogTagMissingError,
  ReleaseBuiltOnOlderHistoryError,
  UntaggedStableTipError,
} from "../../contract/distribution.error.js";
import type {
  AdvanceStableCatalogRequest,
  AdvanceStableCatalogResult,
} from "../../contract/publish/advance-stable-catalog.js";
import { releaseTagName } from "../../domain/publish/catalog-refs.js";
import { advanceDecision } from "../../domain/publish/publication-decision.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";

/** Serves a tagged release on the stable branch of its tool, which carries the tool's own name: the
 * branch gets the tag's own commit, so what was proven at the tag holds for the branch, and never
 * moves back to an older release. */
export class AdvanceStableCatalog {
  constructor(private readonly remote: CatalogRemote) {}

  async execute(request: AdvanceStableCatalogRequest): Promise<AdvanceStableCatalogResult> {
    const { remote, tool, version, redirect } = request;
    const tag = releaseTagName(tool, version);
    return this.remote.session(
      remote,
      async (session) => {
        const refs = await session.readRefs({ branch: tool, tag });
        const decision = advanceDecision({ tool, refs, version });
        switch (decision.kind) {
          case "tag-missing":
            throw new CatalogTagMissingError(tag);
          case "untagged-tip":
            throw new UntaggedStableTipError(tool);
          case "built-on-older-history":
            throw new ReleaseBuiltOnOlderHistoryError(tag, tool);
          case "current":
            return { outcome: "current" };
          case "stale":
            return { outcome: "stale" };
          case "advance":
            await session.pushRef({
              commit: decision.commit,
              ref: `refs/heads/${tool}`,
              mode: "fast-forward",
            });
            return { outcome: "advanced" };
        }
      },
      redirect
    );
  }
}
