import type { GitRedirect } from "../../../../shared/domain/git/git-redirect.js";
import type { AiToolId } from "../../../../shared/domain/tool.js";

/** A plugin a catalog declares, and the version a host must list once it installed it. */
export interface ExpectedPlugin {
  readonly name: string;
  readonly version: string;
}

/** What it takes to prove an install from a Git catalog: the tool's host, the catalog at a ref,
 * the name the host registers it under, and what must come out of it. */
export interface VerifyCatalogInstallRequest {
  readonly tool: AiToolId;
  readonly url: string;
  readonly ref: string;
  /** The name the host registers the catalog under: the catalog's own declared name. */
  readonly marketplace: string;
  readonly plugins: readonly ExpectedPlugin[];
  /** A remote the host reads as another one, so a rehearsal never reaches the real one. */
  readonly redirect?: GitRedirect;
}
