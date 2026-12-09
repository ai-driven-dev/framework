import { samePathSegment } from "../../../../../shared/domain/paths.model.js";
import type { Scope } from "../../../../../shared/domain/scope.js";
import type { HostedCatalog } from "../../../contract/built-catalogs.js";
import { nativeActivationWarning } from "../../../contract/native-activation-warning.js";
import { bestEffortNativeCall, skippedWarning } from "../../../domain/confirmation.js";
import type { HostRefusal, NativeRefusal } from "../../../domain/native-refusal.js";
import { judgeRegistration } from "../../../domain/policy/registration-policy.js";
import {
  parseBuiltMarketplaceDir,
  parseUserBuiltMarketplaceDir,
} from "../../../domain/source/built-marketplace-location.js";
import { resolvedOrSelf } from "../../check-marketplace-source.use-case.js";
import { nativeCatalogProof } from "../native-catalog-proof.js";
import {
  type RegistrationRun,
  type RegistrationSubject,
  warnRegistration,
} from "../registration-run.js";

export interface DeadRegistration {
  readonly marketplace: RegistrationSubject;
  readonly hostName: string;
  readonly builtDir: string;
}

// Only a dead registration with a recognisably AIDD-owned source; `hostName`, never the alias.
export async function reclaimOrReport(
  run: RegistrationRun,
  registration: DeadRegistration,
  addError: NativeRefusal
): Promise<boolean> {
  const { hostName } = registration;
  const warn = (message: string): void => warnRegistration(run, message);
  const refusal = await refusalToReclaim(run, registration, addError);
  if (refusal !== undefined) {
    warn(refusal);
    return false;
  }
  warn(
    `Marketplace '${hostName}' was registered to a directory that no longer exists; re-registering it for this project. Plugins installed from it are removed and the ones this CLI manages are put back.`
  );
  return replaceRegistration(run, { ...registration, location: registration.builtDir });
}

/** Adds a built tree by its directory, a hosted catalog at its ref. */
export function addCatalog(
  activator: RegistrationRun["activator"],
  location: string | HostedCatalog,
  scope: Scope
): HostRefusal {
  return typeof location === "string"
    ? activator.addMarketplace(location, scope)
    : activator.addGitMarketplace(location, scope);
}

/** Removed, re-added from `location`, refs restored: Copilot's forced remove and Claude's remove
 * uninstall them (measured). */
export function replaceRegistration(
  run: RegistrationRun,
  {
    marketplace,
    hostName,
    location,
  }: Omit<DeadRegistration, "builtDir"> & { readonly location: string | HostedCatalog }
): boolean {
  const warn = (message: string): void => warnRegistration(run, message);
  const { activator } = run;
  const installed = activator.refsInstalledFrom(hostName);
  if (installed === undefined) {
    warn(
      nativeActivationWarning(
        `marketplace '${hostName}' not moved to this build: the plugins installed from it could not be listed.`
      )
    );
    return false;
  }
  const removed = bestEffortNativeCall(
    () => activator.removeMarketplace(hostName, marketplace.scope, { force: true }),
    skippedWarning(`unregister stale marketplace '${hostName}'`),
    warn
  ).confirmed;
  if (!removed) return false;
  const added = bestEffortNativeCall(
    () => addCatalog(activator, location, marketplace.scope),
    skippedWarning(`register marketplace '${hostName}'`),
    warn
  ).confirmed;
  if (!added) return false;
  for (const ref of installed)
    bestEffortNativeCall(
      () => activator.enablePlugin(ref, marketplace.scope),
      skippedWarning(`enable plugin '${ref}'`),
      warn
    );
  return true;
}

/** Why a dead registration is not reclaimed, or `undefined` when it is ours to take back. */
async function refusalToReclaim(
  run: RegistrationRun,
  { marketplace, hostName }: DeadRegistration,
  addError: NativeRefusal
): Promise<string | undefined> {
  const judged = judgeRegistration({
    intent: "register",
    ...(await nativeCatalogProof(run, hostName)),
  });
  if (judged.outcome === "refuse") {
    const foreignRef = judged.reconcile;
    return nativeActivationWarning(
      `catalogue '${hostName}' collides with unproven AIDD ownership` +
        `${foreignRef === undefined ? "" : ` and foreign ref '${foreignRef}'`}; host registration left untouched. ${addError.detail}`
    );
  }
  if (!(await builtByThisCli(run, marketplace, hostName)))
    return nativeActivationWarning(
      `catalogue '${hostName}' host catalogue source is unproven; host registration left untouched. ${addError.detail}`
    );
  if (run.activator.registrationState(hostName) !== "dead")
    return skippedWarning(`register marketplace '${hostName}'`)(addError.detail);
  return undefined;
}

async function builtByThisCli(
  run: RegistrationRun,
  marketplace: RegistrationSubject,
  hostName: string
): Promise<boolean> {
  const { fs, platform, projectRoot } = run;
  const registeredSource = (await run.hosts.marketplaceRegistry?.read())?.entries?.get(hostName);
  if (registeredSource === undefined) return false;
  const source = await resolvedOrSelf(fs, registeredSource);
  const userRoot = run.userCacheRoot();
  const locations = [
    parseBuiltMarketplaceDir(await resolvedOrSelf(fs, projectRoot), source, platform),
    userRoot === ""
      ? undefined
      : parseUserBuiltMarketplaceDir(await resolvedOrSelf(fs, userRoot), source, platform),
  ];
  return locations.some(
    (location) =>
      location !== undefined &&
      samePathSegment(location.marketplaceName, marketplace.name, platform) &&
      samePathSegment(location.target, run.toolId, platform)
  );
}
