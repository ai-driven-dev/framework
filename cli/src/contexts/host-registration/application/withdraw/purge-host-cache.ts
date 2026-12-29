import { join } from "node:path";
import { whenAbsent } from "../../../../shared/domain/reading/json-file.js";
import {
  judgeConfirmation,
  judgeEmptiness,
  judgeRegistryClearance,
  type PurgeVerdict,
} from "../../domain/policy/cache-purge-policy.js";
import { readRegistrationRecord } from "../../domain/record/registration-record.js";
import type { HostMarketplaceRegistry } from "../../ports/host-marketplace-registry.js";
import { hostNameFor } from "./host-call.js";
import type {
  CacheCandidateResolver,
  RemovedFromHost,
  WithdrawalDeps,
  WithdrawFromHostRequest,
} from "./withdrawal.js";

/** What a purge reads and deletes with. */
export type PurgeDeps = Pick<WithdrawalDeps, "fs" | "logger">;

/** A cache directory a purge is judged for, named in what it logs. */
interface PurgeTarget {
  readonly candidate: string;
  readonly label: string;
}

/** One marketplace's cache and the facts its purge is judged on. */
interface MarketplaceCache {
  readonly cacheRoot: string;
  readonly binary: string;
  readonly hostName: string;
  /** Whether the host's own CLI confirmed this marketplace's removal. */
  readonly removed: boolean;
}

async function deleteWhenJudged(
  deps: PurgeDeps,
  verdict: PurgeVerdict,
  { candidate, label }: PurgeTarget
): Promise<void> {
  if (!verdict.purge) {
    deps.logger.warn(verdict.warning);
    return;
  }
  await deps.fs.deleteDirectory(candidate);
  deps.logger.info(`${label} purged: ${candidate}`);
}

/** Never gated on emptiness: this directory holds what the host forgets, by `hostName`. */
export async function purgeCachedPlugin(
  deps: PurgeDeps,
  command: WithdrawFromHostRequest,
  confirmed: boolean
): Promise<void> {
  const { tool, plugin, claims, pluginCacheRoot } = command;
  const registrations = readRegistrationRecord(command.registrations);
  if (pluginCacheRoot === undefined) return;
  const hostName = hostNameFor(registrations, plugin.marketplace);
  if (hostName === undefined) return;
  const label = `${tool.toolId}: cache for '${plugin.name}'`;
  const candidate = await claims.resolveCacheCandidate(
    pluginCacheRoot,
    join(hostName, plugin.name),
    label
  );
  if (candidate === null) return;
  await deleteWhenJudged(deps, judgeConfirmation(label, candidate, confirmed), {
    candidate,
    label,
  });
}

/** Only tools a pass ran for (`removed`), and declaring a plugin cache: no path is invented. */
export async function purgeMarketplaceCaches(
  deps: WithdrawalDeps,
  removed: readonly RemovedFromHost[],
  resolveCacheCandidate: CacheCandidateResolver
): Promise<void> {
  for (const { withdrawal, registrations, removedHostNames, keptHostNames } of removed) {
    const { tool, cacheRoot } = withdrawal;
    if (cacheRoot === undefined) continue;
    for (const { hostName } of registrations.marketplaces) {
      if (keptHostNames.has(hostName)) continue;
      await purgeMarketplaceCache(
        { ...deps, reader: deps.ports.marketplaceRegistry(tool.toolId) },
        {
          cacheRoot,
          binary: registrations.binary,
          hostName,
          removed: removedHostNames.has(hostName),
        },
        resolveCacheCandidate
      );
    }
  }
}

/** Containment is not ownership: codex leaves an empty shell (measured); claude is reread. */
async function purgeMarketplaceCache(
  deps: PurgeDeps & { readonly reader: HostMarketplaceRegistry | undefined },
  { cacheRoot, binary, hostName, removed }: MarketplaceCache,
  resolveCacheCandidate: CacheCandidateResolver
): Promise<void> {
  const label = `${binary}: cache for '${hostName}'`;
  const candidate = await resolveCacheCandidate(
    cacheRoot,
    hostName,
    `${binary}: cache path for '${hostName}'`
  );
  if (candidate === null) return;
  const target = { candidate, label };
  const confirmation = judgeConfirmation(label, candidate, removed);
  if (!confirmation.purge) {
    await deleteWhenJudged(deps, confirmation, target);
    return;
  }
  if (deps.reader !== undefined) {
    const verdict = judgeRegistryClearance(
      { binary, hostName, candidate },
      await deps.reader.read()
    );
    await deleteWhenJudged(deps, verdict, target);
    return;
  }
  const entries = await whenAbsent(() => deps.fs.listDirectory(candidate), undefined);
  if (entries === undefined) return;
  await deleteWhenJudged(deps, judgeEmptiness(label, candidate, entries.length), target);
}
