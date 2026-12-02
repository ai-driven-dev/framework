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

/** Host registrations go first, while the built tree they resolve against exists; the claim on the machine record is released last, so a failed local cleanup never frees the shared source. */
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
    // The tool's CLI resolves the marketplace name against the built tree under `.aidd/cache/`, which removing AIDD's state deletes next, and a host may refuse a source that is gone.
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
