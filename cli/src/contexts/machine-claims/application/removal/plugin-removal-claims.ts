import type { HintedMessage } from "../../../../shared/domain/describe-error.js";
import type { ToolId } from "../../../../shared/domain/tool.js";
import type {
  PluginRefGuardQuery,
  PluginRemovalClaims,
} from "../../contract/plugin-removal-claims.js";
import {
  describeGuardedPluginRefMessage,
  frameworkSourceIsShared,
  refAnotherProjectStillNeeds,
} from "../../domain/shared-source-reference.model.js";
import type { MarketplaceListing } from "../../ports/marketplace-listing.js";
import type { DetachNativePluginRefs } from "../ownership/detach-native-plugin-refs.use-case.js";
import type { DetachUserPlugin } from "../ownership/detach-user-plugin.use-case.js";
import type { IsMachineOwnedNativeRef } from "../ownership/is-machine-owned-native-ref.use-case.js";
import type { OtherProjectsReferencing } from "../shared-source/other-projects-referencing.use-case.js";
import type { ResolveReferenceRoot } from "../shared-source/resolve-reference-root.use-case.js";
import { removalClaims } from "./removal-claims.js";

/** What a removal asks the machine about the refs and plugins it lets go of. */
export interface PluginRemovalClaimsDeps {
  readonly isMachineOwnedNativeRef: IsMachineOwnedNativeRef;
  readonly detachNativePluginRefs: DetachNativePluginRefs;
  readonly detachUserPlugin: DetachUserPlugin;
  readonly home: string;
  readonly resolveCacheCandidate: (
    cacheRoot: string,
    relativeSegments: string,
    label: string
  ) => Promise<string | null>;
}

/** What the another-project guard reads about the shared source. */
export interface PluginRefGuardDeps {
  /** The framework marketplace's reserved name, owned by the distribution. */
  readonly frameworkMarketplaceName: string;
  /** Absent skips the another-project guard entirely. */
  readonly otherProjectsReferencing?: OtherProjectsReferencing;
  readonly resolveReferenceRoot: ResolveReferenceRoot;
  /** Absent treats every marketplace as not shared. */
  readonly marketplaceRegistry?: MarketplaceListing;
}

async function marketplaceIsSharedSource(
  deps: PluginRefGuardDeps,
  { marketplaceAlias, projectRoot }: PluginRefGuardQuery
): Promise<boolean> {
  const marketplaces = (await deps.marketplaceRegistry?.list(projectRoot)) ?? [];
  const marketplace = marketplaces.find((m) => m.name === marketplaceAlias);
  return (
    marketplace !== undefined &&
    frameworkSourceIsShared(marketplace.name, marketplace.scope, deps.frameworkMarketplaceName)
  );
}

/** `plugin remove` never decrements `references.json`, so this project's own root is left out. */
async function otherProjectsOf(
  deps: PluginRefGuardDeps,
  otherProjectsReferencing: OtherProjectsReferencing,
  projectRoot: string
): Promise<readonly string[]> {
  const ownRoot = await deps.resolveReferenceRoot.execute(projectRoot);
  return otherProjectsReferencing.execute(ownRoot);
}

function pluginRefGuardMessage(deps: PluginRefGuardDeps) {
  return async (query: PluginRefGuardQuery): Promise<string | HintedMessage | undefined> => {
    const { otherProjectsReferencing } = deps;
    if (otherProjectsReferencing === undefined) return undefined;
    if (!(await marketplaceIsSharedSource(deps, query))) return undefined;
    const otherProjects = await otherProjectsOf(deps, otherProjectsReferencing, query.projectRoot);
    const guarded = refAnotherProjectStillNeeds({
      enablementIsMachineGlobal: query.tool.pluginEnablementIsMachineGlobal(),
      otherProjects,
    });
    if (!guarded) return undefined;
    return describeGuardedPluginRefMessage({ binary: query.binary, ref: query.ref, otherProjects });
  };
}

/** A shared-source ref at a machine-wide host survives `plugin remove` while others use it. */
export function pluginRemovalClaims(
  deps: PluginRemovalClaimsDeps,
  guard: PluginRefGuardDeps
): PluginRemovalClaims {
  return {
    home: deps.home,
    isMachineOwned: (toolId: ToolId, ref: string) =>
      deps.isMachineOwnedNativeRef.execute(toolId, ref),
    guardMessage: pluginRefGuardMessage(guard),
    resolveCacheCandidate: deps.resolveCacheCandidate,
    ...removalClaims(deps.detachNativePluginRefs, deps.detachUserPlugin),
  };
}
