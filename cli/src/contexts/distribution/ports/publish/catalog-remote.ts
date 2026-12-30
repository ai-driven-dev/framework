import type { GitRedirect } from "../../../../shared/domain/git/git-redirect.js";
import type { CatalogSession } from "./catalog-session.js";

/** A Git remote that serves hosted catalogs, one stable branch and one set of version tags per tool. */
export interface CatalogRemote {
  /** Runs `work` over a session on `remote`, and ends the session however `work` ends. What a
   * session stages exists nowhere else: two runs never share one. With a `redirect`, every call
   * of the session reads its `from` as its `to`. */
  session<Result>(
    remote: string,
    work: (session: CatalogSession) => Promise<Result>,
    redirect?: GitRedirect
  ): Promise<Result>;
  /** Whether `remote` holds the tag; a remote that cannot be reached is thrown, never read as
   * holding none. */
  holdsTag(remote: string, tag: string): Promise<boolean>;
}
