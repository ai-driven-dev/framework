import type {
  PluginSourceGitHub,
  PluginSourceLocal,
} from "../../../shared/domain/plugin/source.js";
import type { Scope } from "../../../shared/domain/scope.js";

export const DEFAULT_FRAMEWORK_REPO = "ai-driven-dev/framework";

export type FrameworkSource = PluginSourceGitHub | PluginSourceLocal;

/** A repository source, the framework's own when none is named, at `ref` or at its tip. */
export function remoteFrameworkSource(repo?: string, ref?: string): PluginSourceGitHub {
  return { kind: "github", repo: repo ?? DEFAULT_FRAMEWORK_REPO, ref };
}

/** A directory source. */
export function localFrameworkSource(path: string): PluginSourceLocal {
  return { kind: "local", path };
}

/** The framework marketplace as registered: its name and the scope it ended up at. */
export interface EnsuredFrameworkMarketplace {
  readonly name: string;
  readonly scope: Scope;
}
