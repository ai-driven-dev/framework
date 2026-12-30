import type { HostedCatalog } from "../../../contract/built-catalogs.js";
import { CatalogSwitchRefusedError } from "../../../contract/host-registration.error.js";
import { bestEffortNativeCall, skippedWarning } from "../../../domain/confirmation.js";
import type { NativeMarketplaceSource } from "../../../domain/record/native-marketplace-source.js";
import { nativeCatalogProof } from "../native-catalog-proof.js";
import {
  type RegistrationRun,
  type RegistrationSubject,
  warnRegistration,
} from "../registration-run.js";
import { addCatalog, replaceRegistration } from "./reclaim-dead-registration.js";

/** A catalog the host holds under `hostName`, to be moved to `location`. */
export interface CatalogSwitch {
  readonly marketplace: RegistrationSubject;
  readonly hostName: string;
  readonly location: string | HostedCatalog;
}

/** What a run claims once the host holds the catalog: its name and the source it reads. */
interface HostedClaim {
  readonly hostName: string;
  readonly provenance: NativeMarketplaceSource;
  readonly addedThisRun?: true;
}

const describeLocation = (location: string | HostedCatalog): string =>
  typeof location === "string" ? "this CLI's local build" : `${location.url} at ${location.ref}`;

/** Remove, add from `location`, reinstall. Where the removal loses plugin data, the loss is said
 * first and the switch goes on only with consent; refused, the host is left as it was. */
export async function switchCatalog(run: RegistrationRun, change: CatalogSwitch): Promise<boolean> {
  const { hostName, location } = change;
  if (run.profile.nativeActivation()?.removalDropsPluginData() === true) {
    const to = describeLocation(location);
    warnRegistration(
      run,
      `${run.toolId}: catalogue '${hostName}' moves to ${to}; removing it first uninstalls its plugins and deletes their options, secrets and data, then they are installed again.`
    );
    if (!(await run.consentToSwitch(`Switch ${run.toolId}'s catalogue '${hostName}' to ${to}?`)))
      throw new CatalogSwitchRefusedError(run.toolId, hostName, to);
  }
  return replaceRegistration(run, change);
}

const followsHosted = (held: NativeMarketplaceSource, hosted: HostedCatalog): boolean =>
  held.kind === "git" && held.source === hosted.url && held.ref === hosted.ref;

/** Ours to move: the hosted catalog at another ref, or a source this project's record vouches for. */
async function ownsHeld(
  run: RegistrationRun,
  {
    hostName,
    held,
    hosted,
  }: {
    readonly hostName: string;
    readonly held: NativeMarketplaceSource | null | undefined;
    readonly hosted: HostedCatalog;
  }
): Promise<boolean> {
  if (held?.kind === "git" && held.source === hosted.url) return true;
  return (await nativeCatalogProof(run, hostName)).sourceStatus === "owned";
}

/** Registers a hosted catalog at its ref: a host already on it is left alone, one on another
 * catalog of aidd's is switched, anything else is left untouched with a warning. */
export async function registerHostedMarketplace(
  run: RegistrationRun,
  {
    marketplace,
    hosted,
  }: { readonly marketplace: RegistrationSubject; readonly hosted: HostedCatalog }
): Promise<HostedClaim | undefined> {
  const hostName = marketplace.name;
  const lead = `${run.toolId}: catalogue '${hostName}'`;
  const entries = (await run.hosts.sources?.read(run.projectRoot))?.entries;
  if (entries === undefined) {
    warnRegistration(run, `${lead} host source unreadable; hosted catalogue left unregistered.`);
    return undefined;
  }
  const held = entries.get(hostName);
  if (held != null && followsHosted(held, hosted)) return { hostName, provenance: held };
  if (!entries.has(hostName)) {
    const added = bestEffortNativeCall(
      () => addCatalog(run.activator, hosted, marketplace.scope),
      skippedWarning(`register marketplace '${hostName}'`),
      (message) => warnRegistration(run, message)
    ).confirmed;
    if (!added) return undefined;
  } else if (!(await ownsHeld(run, { hostName, held, hosted }))) {
    warnRegistration(run, `${lead} is held from a source AIDD does not own; left untouched.`);
    return undefined;
  } else if (!(await switchCatalog(run, { marketplace, hostName, location: hosted })))
    return undefined;
  return provenHosted(run, hostName, hosted);
}

async function provenHosted(
  run: RegistrationRun,
  hostName: string,
  hosted: HostedCatalog
): Promise<HostedClaim | undefined> {
  const current = (await run.hosts.sources?.read(run.projectRoot))?.entries?.get(hostName);
  if (current != null && followsHosted(current, hosted))
    return { hostName, provenance: current, addedThisRun: true };
  warnRegistration(
    run,
    `${run.toolId}: catalogue '${hostName}' add returned but the host could not be proven to follow ${describeLocation(hosted)}; no AIDD claim or enablement recorded. Reconcile manually.`
  );
  return undefined;
}
