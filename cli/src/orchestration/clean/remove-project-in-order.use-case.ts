import type { WithdrawFromHost } from "../../contexts/host-registration/application/withdraw/withdraw-from-host.use-case.js";
import type { CleanProjectFiles } from "../../contexts/installation/application/clean/clean-project-files.use-case.js";
import type { ProjectCleanPlan } from "../../contexts/installation/application/clean/project-clean-plan.js";
import type { CleanClaims, ProjectCleanFactsOf, ReleaseProjectClaims } from "./clean-claims.js";

export interface RemoveProjectInOrderRequest {
  plan: ProjectCleanPlan;
  projectRoot: string;
  force: boolean;
}

export interface RemoveProjectInOrderDeps {
  readonly cleanProject: Pick<CleanProjectFiles, "execute">;
  readonly withdrawFromHost: Pick<WithdrawFromHost, "execute">;
  readonly cleanFacts: ProjectCleanFactsOf;
  readonly sharedClaim: CleanClaims["sharedClaim"];
  readonly release: ReleaseProjectClaims;
}

/** Hosts go first, while the built tree exists; the claim goes last: a failed cleanup keeps it. */
export class RemoveProjectInOrder {
  constructor(private readonly deps: RemoveProjectInOrderDeps) {}

  async execute(request: RemoveProjectInOrderRequest): Promise<number> {
    const { plan, projectRoot, force } = request;
    const facts = await this.deps.cleanFacts(projectRoot);
    await this.deps.withdrawFromHost.execute({
      kind: "prove-project-registrations",
      withdrawals: plan.withdrawals,
      facts,
    });
    await this.deps.cleanProject.execute({ kind: "assert-removable", projectRoot, force });
    const sharedSource = await this.deps.sharedClaim({
      projectRoot,
      list: async () => [...facts.marketplaceScopes].map(([name, scope]) => ({ name, scope })),
    });
    // The host resolves the marketplace name against `.aidd/cache/`, which state removal deletes.
    await this.deps.withdrawFromHost.execute({
      kind: "withdraw-project-registrations",
      withdrawals: plan.withdrawals,
      facts: { ...facts, sharedSource },
    });
    const fileCount = await this.deps.cleanProject.execute({ kind: "remove", projectRoot, force });
    await this.deps.release(projectRoot, plan, sharedSource?.resolvedRoot);
    return fileCount;
  }
}
