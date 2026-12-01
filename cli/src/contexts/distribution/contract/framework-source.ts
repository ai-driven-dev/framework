import type {
  PluginSourceGitHub,
  PluginSourceLocal,
} from "../../../shared/domain/plugin/source.js";
import type { Scope } from "../../../shared/domain/scope.js";

export const DEFAULT_FRAMEWORK_REPO = "ai-driven-dev/framework";

/** Where the framework marketplace comes from: a repository (`repo`, optionally at a `ref`) or a
 * directory (`path`). The same two shapes a plugin source takes, so a registration records it
 * as it stands. */
export type FrameworkSource = PluginSourceGitHub | PluginSourceLocal;

/** A repository source, the framework's own when none is named, at `ref` or at its tip. */
export function remoteFrameworkSource(repo?: string, ref?: string): PluginSourceGitHub {
  return { kind: "github", repo: repo ?? DEFAULT_FRAMEWORK_REPO, ref };
}

/** A release-please per-component tag (`cli-v5.9.0`, `aidd-dev-v2.10.0`): a lowercase name, then `-v` and a full version. */
const COMPONENT_RELEASE_TAG_REGEX = /^[a-z][a-z0-9-]*-v\d+\.\d+\.\d+/;

/** Whether `ref` is a component tag: the repository has them, but none is a framework release,
 * whose tags `rootReleaseTags` keeps. */
export function isComponentReleaseTag(ref: string): boolean {
  return COMPONENT_RELEASE_TAG_REGEX.test(ref);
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
