import { isRefOnHost } from "../../domain/record/host-ref.js";
import { recordedRegistrations } from "../../domain/record/registration-record.js";
import {
  callHost,
  describeSharedSourceSurvival,
  inspectProjectRefs,
  stillNeededBy,
  survivingCachePaths,
} from "./host-call.js";
import { type ProjectToolRun, uninstallProjectRef } from "./uninstall-project-ref.js";
import type {
  ProjectCleanFacts,
  ProjectRegistrationWithdrawal,
  RemovedFromHost,
  WithdrawalDeps,
} from "./withdrawal.js";

/** Never edits a host's registry file: it is the host's. A tool without its binary is named. */
export async function withdrawProjectRegistrations(
  deps: WithdrawalDeps,
  withdrawals: readonly ProjectRegistrationWithdrawal[],
  facts: ProjectCleanFacts
): Promise<readonly RemovedFromHost[]> {
  const removed: RemovedFromHost[] = [];
  for (const withdrawal of withdrawals) {
    const registrations = recordedRegistrations(withdrawal.registrations);
    const fates = await withdrawProjectTool(deps, { withdrawal, registrations }, facts);
    if (fates !== undefined) removed.push({ withdrawal, registrations, ...fates });
  }
  return removed;
}

async function withdrawProjectTool(
  deps: WithdrawalDeps,
  { withdrawal, registrations }: Pick<ProjectToolRun, "withdrawal" | "registrations">,
  facts: ProjectCleanFacts
): Promise<Pick<RemovedFromHost, "removedHostNames" | "keptHostNames"> | undefined> {
  const { binary } = registrations;
  const activator = deps.ports.reachableActivator(binary);
  if (activator === undefined) {
    deps.logger.warn(
      `${binary}: registration left in place, the ${binary} CLI is not on the PATH.` +
        survivingCachePaths(withdrawal.cacheRoot, registrations)
    );
    return undefined;
  }
  const run = { deps, activator, withdrawal, registrations, facts };
  // Refs first (measured): Copilot refuses removing over installed plugins, Codex leaves them on.
  for (const ref of registrations.pluginRefs) {
    await uninstallProjectRef(run, ref);
  }
  const removedHostNames = new Set<string>();
  const keptHostNames = new Set<string>();
  for (const { alias, hostName } of registrations.marketplaces) {
    const fate = await removeProjectMarketplace(run, alias, hostName);
    if (fate === "removed") removedHostNames.add(hostName);
    if (fate === "kept") keptHostNames.add(hostName);
  }
  return { removedHostNames, keptHostNames };
}

/** `kept`: left registered on purpose, and said so; `left`: left registered, said nowhere else. */
type MarketplaceFate = "removed" | "kept" | "left";

// `alias` resolves this project's registry entry; `hostName` is what reaches the host's CLI.
async function removeProjectMarketplace(
  run: ProjectToolRun,
  alias: string,
  hostName: string
): Promise<MarketplaceFate> {
  const { deps, activator, withdrawal, registrations, facts } = run;
  const { binary } = registrations;
  const scope = facts.marketplaceScopes.get(alias);
  if (scope === undefined) {
    deps.logger.warn(
      `${binary}: '${alias}' is no longer a registered marketplace here, so its scope cannot be resolved — its ${binary} registration was left in place.`
    );
    return "left";
  }
  if (scope === "user") {
    // Machine-scope: one project's `clean` must never unregister it, nor drop its cache.
    const survival = describeSharedSourceSurvival(
      hostName,
      withdrawal.cacheRoot,
      facts.sharedSource
    );
    deps.logger.warn({
      ...survival,
      text: `${binary}: '${hostName}' is shared by every project on this machine — left registered. ${survival.text}`,
    });
    return "kept";
  }
  return facts.exclusive(async () => {
    if (await heldByMachine(run, alias, hostName)) return "kept";
    if (await holdsPersonalRef(run, hostName)) return "left";
    const removed = await callHost(
      deps,
      () => activator.removeMarketplace(hostName, scope),
      `${binary} marketplace remove '${hostName}'`
    );
    return removed ? "removed" : "left";
  });
}

/** A machine-global host's marketplace another project may still use stays registered, named. */
async function heldByMachine(
  run: ProjectToolRun,
  alias: string,
  hostName: string
): Promise<boolean> {
  const { deps, withdrawal, registrations, facts } = run;
  const { tool } = withdrawal;
  if (!tool.pluginEnablementIsMachineGlobal()) return false;
  const { binary } = registrations;
  const machine = await facts.machine.claimedRefs(tool.toolId);
  if (machine === undefined && alias !== facts.frameworkAlias) {
    deps.logger.warn(
      `${binary}: '${hostName}' is machine-global but no user manifest can prove no other project still uses it — left registered for manual cleanup.`
    );
    return true;
  }
  const refs = (machine ?? []).filter((ref) => isRefOnHost(ref, hostName));
  if (refs.length === 0) return false;
  const others = await facts.machine.othersHolding(tool.toolId, refs, facts.projectRoot);
  deps.logger.warn(
    `${binary}: '${hostName}' carries AIDD-owned machine plugin refs — left registered for explicit user-scope removal.${stillNeededBy(others)}`
  );
  return true;
}

/** A catalogue still holding a ref no claim names keeps it for the person, who installed it. */
async function holdsPersonalRef(run: ProjectToolRun, hostName: string): Promise<boolean> {
  const verdict = await inspectProjectRefs(run.deps, run, hostName);
  return "refs" in verdict && verdict.foreignRef !== undefined;
}
