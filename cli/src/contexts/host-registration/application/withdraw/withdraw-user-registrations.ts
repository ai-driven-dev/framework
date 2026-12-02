import { RegistrationRefusedError } from "../../contract/host-registration.error.js";
import { binaryAbsentNotice } from "../../domain/binary-absent.js";
import type { HostRefusal } from "../../domain/native-refusal.js";
import {
  type RegistrationRecord,
  recordedRegistrations,
} from "../../domain/record/registration-record.js";
import type { HostActions } from "../../ports/host-actions.js";
import { callHost, survivingCachePaths } from "./host-call.js";
import type { RemovedFromHost, UserRegistrationWithdrawal, WithdrawalDeps } from "./withdrawal.js";

/** Nothing is undone for a tool whose binary is absent, and its canonical claims are kept. */
export function reachableUserActivator(
  deps: WithdrawalDeps,
  withdrawal: UserRegistrationWithdrawal,
  registrations: RegistrationRecord
): HostActions {
  const activator = deps.ports.reachableActivator(registrations.binary);
  if (activator === undefined)
    throw new RegistrationRefusedError(
      `${describeBinaryAbsent(withdrawal, registrations)} User clean refused; canonical claims retained.`
    );
  return activator;
}

/** The purge comes afterwards: a host's CLI resolves what it unregisters against the built tree still on disk. A host refusal throws, so remaining claims are kept. */
export async function withdrawUserRegistrations(
  deps: WithdrawalDeps,
  withdrawals: readonly UserRegistrationWithdrawal[]
): Promise<readonly RemovedFromHost[]> {
  const removed: RemovedFromHost[] = [];
  for (const withdrawal of withdrawals) {
    const registrations = recordedRegistrations(withdrawal.registrations);
    const activator = reachableUserActivator(deps, withdrawal, registrations);
    const removedHostNames = withdrawUserTool(deps, activator, { withdrawal, registrations });
    removed.push({ withdrawal, registrations, removedHostNames });
  }
  return removed;
}

/** One tool's user withdrawal and its record as the host read it. */
interface UserTool {
  readonly withdrawal: UserRegistrationWithdrawal;
  readonly registrations: RegistrationRecord;
}

function withdrawUserTool(
  deps: WithdrawalDeps,
  activator: HostActions,
  { withdrawal, registrations }: UserTool
): ReadonlySet<string> {
  const { binary, marketplaces } = registrations;
  const steps: [string, () => HostRefusal][] = [
    ...withdrawal.claimedRefs.map((ref): [string, () => HostRefusal] => [
      `plugin uninstall '${ref}'`,
      () => activator.uninstallPlugin(ref, "user"),
    ]),
    ...marketplaces.map(({ hostName }): [string, () => HostRefusal] => [
      `marketplace remove '${hostName}'`,
      () => activator.removeMarketplace(hostName, "user"),
    ]),
  ];
  for (const [step, call] of steps) {
    if (!callHost(deps, call, `${binary} ${step}`))
      throw new RegistrationRefusedError(
        `${binary}: user clean refused after ${step} failed; canonical claims retained.`
      );
  }
  return new Set(marketplaces.map(({ hostName }) => hostName));
}

function describeBinaryAbsent(
  withdrawal: UserRegistrationWithdrawal,
  registrations: RegistrationRecord
): string {
  const { cacheRoot, claimedRefs } = withdrawal;
  const { binary } = registrations;
  const base =
    `${binaryAbsentNotice(binary, "registration")} ` +
    `It would have unregistered ${registrations.marketplaces.length} marketplace(s) ` +
    `and ${claimedRefs.length} plugin ref(s).`;
  return base + survivingCachePaths(cacheRoot, registrations);
}
