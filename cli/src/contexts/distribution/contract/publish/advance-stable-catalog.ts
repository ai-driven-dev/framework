import type { GitRedirect } from "../../../../shared/domain/git/git-redirect.js";

export interface AdvanceStableCatalogRequest {
  readonly remote: string;
  /** A remote read as another one, so a rehearsal never reaches the real one. */
  readonly redirect?: GitRedirect;
  /** The id of the tool: it names the tag family and the stable branch of its catalog. */
  readonly tool: string;
  /** The hosted model variant of the tool's catalog, served on a branch and tag family of its own. */
  readonly variant?: "models";
  readonly version: string;
}

export interface AdvanceStableCatalogResult {
  readonly outcome: "advanced" | "current" | "stale";
}
