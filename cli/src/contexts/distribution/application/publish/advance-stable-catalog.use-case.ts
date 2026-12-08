import {
  CatalogTagMissingError,
  ReleaseBuiltOnOlderHistoryError,
  UntaggedStableTipError,
} from "../../contract/distribution.error.js";
import type {
  AdvanceStableCatalogRequest,
  AdvanceStableCatalogResult,
} from "../../contract/publish/advance-stable-catalog.js";
import { catalogChannel, releaseTagName } from "../../domain/publish/catalog-refs.js";
import { advanceDecision } from "../../domain/publish/publication-decision.js";
import type { CatalogRemote } from "../../ports/publish/catalog-remote.js";

/** Serves a tagged release on the stable branch of its catalog, which carries the channel's name: the
 * branch gets the tag's own commit, so what was proven at the tag holds for the branch, and never
 * moves back to an older release. */
export class AdvanceStableCatalog {
  constructor(private readonly remote: CatalogRemote) {}

  async execute(request: AdvanceStableCatalogRequest): Promise<AdvanceStableCatalogResult> {
    const { remote, tool, variant, version, redirect } = request;
    const channel = catalogChannel(tool, variant);
    const tag = releaseTagName(channel, version);
    return this.remote.session(
      remote,
      async (session) => {
        const refs = await session.readRefs({ branch: channel, tag });
        const decision = advanceDecision({ channel, refs, version });
        switch (decision.kind) {
          case "tag-missing":
            throw new CatalogTagMissingError(tag);
          case "untagged-tip":
            throw new UntaggedStableTipError(channel);
          case "built-on-older-history":
            throw new ReleaseBuiltOnOlderHistoryError(tag, channel);
          case "current":
            return { outcome: "current" };
          case "stale":
            return { outcome: "stale" };
          case "advance":
            await session.pushRef({
              commit: decision.commit,
              ref: `refs/heads/${channel}`,
              mode: "fast-forward",
            });
            return { outcome: "advanced" };
        }
      },
      redirect
    );
  }
}
