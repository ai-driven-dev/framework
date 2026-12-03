import type { MarketplaceBuilds } from "../../contexts/distribution/contract/built-marketplaces.js";
import type { InspectDeclaredMarketplaces } from "../../contexts/host-registration/application/inspect/inspect-declared-marketplaces.use-case.js";
import type { InspectHostRegistration } from "../../contexts/host-registration/application/inspect/inspect-host-registration.use-case.js";
import {
  registrationIssueOf,
  staleDeclarationIssue,
  undeclaredMarketplaceIssue,
  unparseableSettingsIssue,
} from "../../contexts/host-registration/application/inspect/registration-issues.js";
import type { InspectDeclaredMarketplacesResult } from "../../contexts/host-registration/contract/inspect-declared-marketplaces-result.js";
import type { HostCandidate } from "../../contexts/host-registration/contract/inspect-host-registration-request.js";
import type { RegistrationIssue } from "../../contexts/host-registration/contract/registration-issue.js";
import type { RegisteredPluginsOfTool } from "../../contexts/installation/contract/registered-plugins.js";
import type { ResolveRegisteredBuilds } from "./resolve-registered-builds.use-case.js";

export interface CheckRegistrationRequest {
  projectRoot: string;
  allowedIds: Set<string> | null;
  /** A global install declares nothing in a project's settings, so it skips that check. */
  globalInstall?: boolean;
}

export interface CheckRegistrationDeps {
  readonly resolve: Pick<ResolveRegisteredBuilds, "execute">;
  readonly declared: InspectDeclaredMarketplaces;
  readonly inspectHost: Pick<InspectHostRegistration, "execute">;
}

/** `unanswerable` is the normal state on a machine that has never run that binary. */
export class CheckRegistration {
  constructor(private readonly deps: CheckRegistrationDeps) {}

  async execute(command: CheckRegistrationRequest): Promise<RegistrationIssue[]> {
    const { registered, declaredNames, userCacheRoot, built } = await this.deps.resolve.execute({
      projectRoot: command.projectRoot,
      allowedIds: command.allowedIds,
    });
    return [
      ...(command.globalInstall === true
        ? []
        : await this.undeclaredMarketplaces(command, declaredNames)),
      ...(await this.hostRegistrations({
        command,
        registered,
        built,
        userCacheRoot,
      })),
    ];
  }

  /** A machine-local settings file is untracked (absolute paths): only this check sees edits. */
  private async undeclaredMarketplaces(
    command: CheckRegistrationRequest,
    declaredNames: ReadonlyMap<string, readonly string[]>
  ): Promise<RegistrationIssue[]> {
    const issues: RegistrationIssue[] = [];
    for (const [toolId, marketplaceNames] of declaredNames) {
      const declared: InspectDeclaredMarketplacesResult = await this.deps.declared.execute({
        projectRoot: command.projectRoot,
        toolId,
        marketplaceNames,
      });
      issues.push(
        ...declared.unparseable.map(unparseableSettingsIssue),
        ...declared.findings.map(undeclaredMarketplaceIssue),
        ...declared.stale.map(staleDeclarationIssue)
      );
    }
    return issues;
  }

  /** Also catches a host registry holding this marketplace name at another source: sync's twin. */
  private async hostRegistrations({
    command,
    registered,
    built,
    userCacheRoot,
  }: {
    command: CheckRegistrationRequest;
    registered: readonly RegisteredPluginsOfTool[];
    built: MarketplaceBuilds["built"];
    userCacheRoot: string;
  }): Promise<RegistrationIssue[]> {
    const hosts: HostCandidate[] = registered.map(({ toolId, expectedPlugins }) => ({
      tool: toolId,
      expectedPlugins,
      marketplaces: built.get(toolId) ?? [],
    }));
    const { findings } = await this.deps.inspectHost.execute({
      projectRoot: command.projectRoot,
      userCacheRoot,
      scope: command.globalInstall === true ? "user" : "project",
      hosts,
    });
    return findings.map(registrationIssueOf);
  }
}
