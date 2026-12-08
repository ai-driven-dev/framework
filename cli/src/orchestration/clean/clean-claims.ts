import type { ListMarketplaces } from "../../contexts/distribution/application/list-marketplaces.use-case.js";
import type { ProjectCleanFacts } from "../../contexts/host-registration/application/withdraw/withdrawal.js";
import type { ProjectCleanPlan } from "../../contexts/installation/application/clean/project-clean-plan.js";
import type { detachProjectClaims } from "../../contexts/machine-claims/application/removal/detach-project-claims.js";
import type { readMachineClaims } from "../../contexts/machine-claims/application/removal/read-machine-claims.js";
import type { ResolvePurgeCandidate } from "../../contexts/machine-claims/application/resolve-purge-candidate.use-case.js";
import type { dropSourceClaim } from "../../contexts/machine-claims/application/shared-source/drop-source-claim.js";
import type { readSharedSourceClaim } from "../../contexts/machine-claims/application/shared-source/read-shared-source-claim.js";
import type { Lock } from "../../shared/ports/lock.js";

export interface CleanClaims {
  readonly referencingProjects?: { listAllReferencingProjects(): Promise<readonly string[]> };
  readonly sharedClaim: ReturnType<typeof readSharedSourceClaim>;
  readonly dropClaim: ReturnType<typeof dropSourceClaim>;
  readonly detach: ReturnType<typeof detachProjectClaims>;
  readonly machineClaims: ReturnType<typeof readMachineClaims>;
  readonly exclusive: Lock;
  readonly purgeCache: Pick<ResolvePurgeCandidate, "execute">;
  readonly frameworkMarketplaceName: string;
}

export type ProjectCleanFactsOf = (projectRoot: string) => Promise<ProjectCleanFacts>;

export function projectCleanFactsOf(
  claims: Pick<
    CleanClaims,
    "frameworkMarketplaceName" | "machineClaims" | "exclusive" | "purgeCache"
  >,
  marketplaces: Pick<ListMarketplaces, "execute">
): ProjectCleanFactsOf {
  return async (projectRoot) => {
    const { marketplaces: registered } = await marketplaces.execute({ projectRoot });
    return {
      projectRoot,
      marketplaceScopes: new Map(registered.map((m) => [m.name, m.scope] as const)),
      sharedSource: undefined,
      frameworkAlias: claims.frameworkMarketplaceName,
      machine: claims.machineClaims,
      exclusive: (action) => claims.exclusive.withExclusiveAccess(action),
      resolveCacheCandidate: (cacheRoot, segments, label) =>
        claims.purgeCache.execute(cacheRoot, segments, label),
    };
  };
}

export type ReleaseProjectClaims = (
  projectRoot: string,
  plan: Pick<ProjectCleanPlan, "userPlugins" | "nativeRefs">,
  sharedRoot: string | undefined
) => Promise<void>;

export function claimReleaseOf(
  claims: Pick<CleanClaims, "dropClaim" | "detach">
): ReleaseProjectClaims {
  return async (projectRoot, plan, sharedRoot) => {
    await claims.dropClaim(sharedRoot);
    await claims.detach(projectRoot, plan.userPlugins, plan.nativeRefs);
  };
}
