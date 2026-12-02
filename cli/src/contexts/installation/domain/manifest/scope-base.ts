import type { Scope } from "../../../../shared/domain/scope.js";
import type { AiToolId } from "../../../../shared/domain/tool.js";
import { UnresolvableUserScopeError } from "../../contract/installation.error.js";

export interface ScopeBaseQuery {
  readonly scope: Scope;
  readonly projectRoot: string;
  /** A thunk: only a user scope reads it. */
  readonly userBaseDir: () => string | null | undefined;
  readonly toolId: AiToolId;
}

/** A user scope the tool no longer explains throws: falling back to `projectRoot` would resolve a deletion or a drift check against the wrong directory. */
export function resolveScopeBase({
  scope,
  projectRoot,
  userBaseDir,
  toolId,
}: ScopeBaseQuery): string {
  if (scope === "project") return projectRoot;
  const dir = userBaseDir();
  if (dir === null || dir === undefined) throw new UnresolvableUserScopeError(toolId);
  return dir;
}
