import { MarketplaceSourceConflictError } from "../../../contract/host-registration.error.js";
import {
  describePluginDiff,
  judgeConflict,
  type MarketplaceCatalogIdentity,
  pluginSetDifference,
} from "../../../domain/source/marketplace-source-conflict.js";
import {
  isDriftFound,
  judgeDrift,
  type MarketplaceSourceDrift,
  type MarketplaceSourceDriftContext,
} from "../../../domain/source/marketplace-source-drift.js";
import { resolvedDrift, resolvedOrSelf } from "../../check-marketplace-source.use-case.js";
import type { NativeCatalogProof } from "../native-catalog-proof.js";
import {
  marketplaceRegistryOf,
  type RegistrationRun,
  type RegistrationSubject,
  warnRegistration,
} from "../registration-run.js";

export interface CatalogRequest {
  readonly builtDir: string;
  readonly identity: MarketplaceCatalogIdentity;
  readonly marketplace: RegistrationSubject;
}

/** Claude re-adds over a different catalog under one name with no prompt or error, so this refuses it; a newer shared build returns `skip`, never written backward. */
export async function guardAgainstConflict(
  run: RegistrationRun,
  request: CatalogRequest,
  proof: NativeCatalogProof
): Promise<"skip" | "repoint" | undefined> {
  const { builtDir, identity: requestedIdentity, marketplace } = request;
  const { profile } = run;
  const requestedSource = await resolvedOrSelf(run.fs, builtDir);
  const driftContext = driftContextOf(run, marketplace);
  const reader = marketplaceRegistryOf(run);
  if (reader === undefined) return decideWithoutRegistry(run, request, proof);
  const check = await run.catalogs.checkSource.execute(
    { tool: profile, reader },
    { requestedSource, requestedIdentity, driftContext }
  );
  if (check !== undefined && isDriftFound(check))
    return decideOnDrift(
      run,
      check.drift,
      `${run.toolId}'s marketplace registry (${check.location})`
    );
  const verdict = judgeConflict(check);
  if (verdict.outcome === "proceed") return undefined;
  const { conflict } = verdict;
  const diff = pluginSetDifference(conflict.registeredIdentity, conflict.requestedIdentity);
  throw new MarketplaceSourceConflictError(
    `Marketplace '${conflict.name}' is already registered from a different catalog: ` +
      `${conflict.registeredSource} differs from the one requested, ${conflict.requestedSource} ` +
      `— plugins ${describePluginDiff(diff)}, per ${conflict.location}. ` +
      `Do not remove a catalogue another user or project may depend on.`
  );
}

function driftContextOf(
  run: RegistrationRun,
  marketplace: RegistrationSubject
): MarketplaceSourceDriftContext {
  return {
    userCacheRoot: run.userCacheRoot(),
    projectRoot: run.projectRoot,
    marketplaceName: marketplace.name,
    target: run.profile.toolId,
    platform: run.platform,
  };
}

const isOlderBuild = (drift: MarketplaceSourceDrift): boolean => drift.kind === "version-ahead";

/** Codex and Copilot refuse a re-add from another source (probed 0.172.0, 1.0.114), so an older build is moved. */
async function decideWithoutRegistry(
  run: RegistrationRun,
  request: CatalogRequest,
  proof: NativeCatalogProof
): Promise<"skip" | "repoint" | undefined> {
  const drift = await registryLessDrift(run, request, proof);
  if (drift === undefined) return undefined;
  if (isOlderBuild(drift)) return "repoint";
  return decideOnDrift(
    run,
    drift,
    `${run.toolId}'s marketplace '${request.identity.name}' (${proof.source?.source})`
  );
}

async function registryLessDrift(
  run: RegistrationRun,
  { builtDir, marketplace }: CatalogRequest,
  proof: NativeCatalogProof
): Promise<MarketplaceSourceDrift | undefined> {
  const registeredSource = proof.source?.source;
  if (registeredSource === undefined) return undefined;
  const requestedSource = await resolvedOrSelf(run.fs, builtDir);
  return resolvedDrift(
    run.fs,
    { registeredSource, requestedSource },
    driftContextOf(run, marketplace)
  );
}

/** A host on a newer build is warned, not thrown, so a caller iterating tools proceeds. */
function decideOnDrift(
  run: RegistrationRun,
  drift: MarketplaceSourceDrift,
  where: string
): "skip" | undefined {
  const verdict = judgeDrift(drift);
  if (verdict.outcome !== "skip") return undefined;
  const { registeredVersion, requestedVersion } = verdict.reason;
  warnRegistration(run, {
    text:
      `${where} already carries a newer ` +
      `aidd-framework build, ${registeredVersion}, than this run's own ${requestedVersion} — ` +
      "not registering this run's build over it.",
    hint: "update-cli",
  });
  return "skip";
}
