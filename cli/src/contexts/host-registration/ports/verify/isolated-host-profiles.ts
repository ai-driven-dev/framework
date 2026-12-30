import type { GitRedirect } from "../../../../shared/domain/git/git-redirect.js";
import type { AiToolId } from "../../../../shared/domain/tool.js";
import type { CatalogInstallHost } from "./catalog-install-host.js";

/** A host profile of its own: a home and a state the machine's never touches. */
export interface IsolatedHostProfile {
  readonly host: CatalogInstallHost;
  /** Removes everything the profile holds. */
  dispose(): Promise<void>;
}

/** Where a tool's host is run to prove an install without touching what the machine holds. */
export interface IsolatedHostProfiles {
  /** A fresh profile; `redirect` makes the host's Git read one remote as another. */
  open(tool: AiToolId, options: { readonly redirect?: GitRedirect }): Promise<IsolatedHostProfile>;
}
