import { samePathSegment } from "../../../../shared/domain/paths.model.js";
import type {
  NativeMarketplaceRegistration,
  NativeMarketplaceSource,
} from "../../domain/record/native-marketplace-source.js";
import { pluginRefsOf, recordedMarketplaces } from "../../domain/record/registration-record.js";
import { parseUserBuiltMarketplaceDir } from "../../domain/source/built-marketplace-location.js";
import {
  findForeignRef,
  type NativeMarketplaceSourceInspection,
} from "../../domain/source-proof.js";
import {
  resolvedLocalMarketplaceSource,
  resolvedOrSelf,
} from "../check-marketplace-source.use-case.js";
import { inspectHostSource } from "../read-host.js";
import { type RegistrationRun, warnRegistration } from "./registration-run.js";

export interface NativeCatalogProof {
  readonly canonical: boolean;
  readonly hostReadable: boolean;
  readonly sourceStatus: "absent" | "owned" | "unproven";
  readonly source?: NativeMarketplaceSource;
  readonly sourceReason?: string;
  readonly foreignRef?: string;
  readonly unreadable?: string;
}

export async function nativeCatalogProof(
  run: RegistrationRun,
  hostName: string,
  fresh?: NativeMarketplaceRegistration
): Promise<NativeCatalogProof> {
  const { profile, projectRoot, claims } = run;
  const machine = await claims.machine();
  const persisted = await claims.persistedProject();
  const registration = registrationOf(run, hostName, { machine, persisted, fresh });
  const sourceProof = await adoptingOwnBuild(
    run,
    registration.entry,
    await inspectHostSource(run.hosts.sources, projectRoot, registration.entry)
  );
  const base = {
    canonical: registration.canonical,
    sourceStatus: sourceProof.status,
    ...(sourceProof.current === undefined ? {} : { source: sourceProof.current }),
    ...(sourceProof.reason === undefined ? {} : { sourceReason: sourceProof.reason }),
  };
  const reader = run.hosts.pluginRegistry;
  if (reader === undefined) return { ...base, hostReadable: false };
  const reading = await reader.read(projectRoot);
  if (reading.absent === true) return { ...base, hostReadable: true };
  if (reading.refs === undefined)
    return { ...base, hostReadable: false, unreadable: reading.unreadable ?? reading.location };
  const foreignRef = findForeignRef(reading.refs, {
    hostName,
    ownedRefs: claimedRefs(run, { machine, persisted }),
    inUse: (enabled) => profile.hostRefInUse(enabled),
  });
  return { ...base, hostReadable: true, ...(foreignRef === undefined ? {} : { foreignRef }) };
}

/** A listed source with no recorded claim, rooted in this CLI's own shared build of this
 * marketplace and tool, is ours: only this CLI writes there. */
async function adoptingOwnBuild(
  run: RegistrationRun,
  entry: NativeMarketplaceRegistration,
  inspection: NativeMarketplaceSourceInspection
): Promise<NativeMarketplaceSourceInspection> {
  if (entry.provenance !== undefined) return inspection;
  const listed = (await run.hosts.sources?.read(run.projectRoot))?.entries?.get(entry.hostName);
  if (listed?.kind !== "effective-list" || listed.sourceType !== "local") return inspection;
  const [root, cache] = await Promise.all([
    resolvedOrSelf(run.fs, listed.root),
    resolvedOrSelf(run.fs, run.userCacheRoot()),
  ]);
  const location = parseUserBuiltMarketplaceDir(cache, root, run.platform);
  const ours =
    location !== undefined &&
    samePathSegment(location.marketplaceName, entry.alias, run.platform) &&
    samePathSegment(location.target, run.toolId, run.platform);
  return ours ? { status: "owned", current: listed } : inspection;
}

interface HeldRecords {
  readonly machine: Awaited<ReturnType<RegistrationRun["claims"]["machine"]>>;
  readonly persisted: Awaited<ReturnType<RegistrationRun["claims"]["persistedProject"]>>;
}

/** The registration a host name stands for, and whether this CLI holds a claim on it: a fresh
 * one, one the machine record keeps, or one this project's own record keeps. */
function registrationOf(
  run: RegistrationRun,
  hostName: string,
  { machine, persisted, fresh }: HeldRecords & { fresh: NativeMarketplaceRegistration | undefined }
): { entry: NativeMarketplaceRegistration; canonical: boolean } {
  const onMachine = recordedMarketplaces(machine).find((entry) => entry.hostName === hostName);
  const local = run.profile.pluginEnablementIsMachineGlobal()
    ? undefined
    : recordedMarketplaces(persisted).find((entry) => entry.hostName === hostName);
  return {
    entry: fresh ?? onMachine ?? local ?? { alias: hostName, hostName },
    canonical: fresh !== undefined || onMachine !== undefined || local !== undefined,
  };
}

/** Every plugin ref a claim of this CLI covers: the machine's, and this project's when the host
 * enables plugins per project. */
function claimedRefs(run: RegistrationRun, { machine, persisted }: HeldRecords): Set<string> {
  return new Set([
    ...(machine?.claimedRefs ?? []),
    ...(run.profile.pluginEnablementIsMachineGlobal() ? [] : pluginRefsOf(persisted)),
  ]);
}

export async function proveAddedSource(
  run: RegistrationRun,
  hostName: string,
  builtDir: string
): Promise<NativeMarketplaceSource | undefined> {
  const { toolId } = run;
  const reading = await run.hosts.sources?.read(run.projectRoot);
  const current = reading?.entries?.get(hostName);
  const expected = await resolvedOrSelf(run.fs, builtDir);
  if (current && (await resolvedLocalMarketplaceSource(run.fs, current)) === expected)
    return current;
  warnRegistration(
    run,
    `${toolId}: catalogue '${hostName}' add returned but effective host source could not be proven as '${expected}'; no AIDD claim or enablement recorded. Reconcile manually.`
  );
  return undefined;
}
