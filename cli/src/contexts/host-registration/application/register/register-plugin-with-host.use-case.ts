import type { HintedMessage } from "../../../../shared/domain/describe-error.js";
import type { Scope } from "../../../../shared/domain/scope.js";
import type { ToolId } from "../../../../shared/domain/tool.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { BuiltCatalogs } from "../../contract/built-catalogs.js";
import type { ClaimsView } from "../../contract/claims-view.js";
import { bestEffortNativeCall, skippedWarning } from "../../domain/confirmation.js";
import { judgeRegistration } from "../../domain/policy/registration-policy.js";
import { enableRefs } from "./enable-refs.js";
import { nativeCatalogProof } from "./native-catalog-proof.js";
import type {
  HostRegistrationOutcome,
  RegisteredMarketplace,
  RegistrationLogger,
} from "./registration-outcome.js";
import {
  type CatalogReaders,
  type RegistrationRun,
  type RegistrationSubject,
  warnRegistration,
} from "./registration-run.js";
import type { NativeHost, ResolveNativeHost } from "./resolve-native-host.use-case.js";
import { type SettledMarketplaces, settleMarketplaces } from "./settle-marketplaces.js";

export interface RegisterPluginWithHostRequest<M extends RegistrationSubject> {
  readonly toolId: ToolId;
  readonly projectRoot: string;
  readonly scope: Scope;
  readonly marketplaces: readonly M[];
  readonly claims: ClaimsView;
  readonly build: BuiltCatalogs<M>;
  /** The refs this run enables, given the host name each proven marketplace answers to. */
  readonly refsToEnable: (hostNameByAlias: ReadonlyMap<string, string>) => string[];
  readonly userCacheRoot: () => string;
  /** Every warning goes to the logger and is kept, in order, for the caller's result. */
  readonly sink: {
    readonly logger: RegistrationLogger;
    readonly warnings: (string | HintedMessage)[];
  };
}

export type RegisterPluginWithHostResult =
  | { readonly status: "unconfigured" }
  | { readonly status: "binary-missing"; readonly binary: string }
  | { readonly status: "activated"; readonly outcome: HostRegistrationOutcome };

/** What the use case holds: the file reader, the answer to which native plugin CLI drives a
 * tool, and the platform whose path rules compare what a host stored with what this run
 * resolved. Only a tool whose profile declares a registry is ever looked up in its host's
 * registries, so a tool with none wired still registers. */
export interface RegisterPluginWithHostDeps {
  readonly fs: FileReader;
  readonly catalogs: CatalogReaders;
  readonly nativeHosts: ResolveNativeHost;
  readonly platform: string;
}

export class RegisterPluginWithHost {
  constructor(private readonly deps: RegisterPluginWithHostDeps) {}

  /** Registers every marketplace with the tool's own CLI and enables the refs this run asks
   * for. Each step is independently best-effort: one failing plugin or marketplace warns and
   * lets the others through. A host refusal is reported; anything else propagates. */
  async execute<M extends RegistrationSubject>(
    command: RegisterPluginWithHostRequest<M>
  ): Promise<RegisterPluginWithHostResult> {
    const host = this.deps.nativeHosts.execute(command.toolId);
    if (host === undefined) return { status: "unconfigured" };
    const { activator, binary } = host;
    if (!activator.isAvailable()) return { status: "binary-missing", binary };
    const run = this.runOf(command, host);
    const settled = await settleMarketplaces(run, command);
    const { marketplaces, preservedMarketplaces, catalogClaims, buildFailed } = settled;
    const outcome = { marketplaces, preservedMarketplaces, catalogClaims, buildFailed };
    const proven = await upgradeProven(run, settled);
    const pluginRefs = await enableRefs(run, command, proven);
    await updateRefsDifferingFromCatalog(run, command.scope, pluginRefs);
    return { status: "activated", outcome: { ...outcome, pluginRefs } };
  }

  private runOf<M extends RegistrationSubject>(
    command: RegisterPluginWithHostRequest<M>,
    { profile, activator, hosts }: NativeHost
  ): RegistrationRun {
    const { toolId, projectRoot, claims, userCacheRoot, sink } = command;
    const { fs, catalogs, platform } = this.deps;
    return {
      toolId,
      profile,
      activator,
      fs,
      catalogs,
      hosts,
      projectRoot,
      claims,
      userCacheRoot,
      platform,
      logger: sink.logger,
      warnings: sink.warnings,
    };
  }
}

/** The registrations still proven after this run, each one a marketplace the host held before
 * asked to upgrade. */
async function upgradeProven(
  run: RegistrationRun,
  settled: SettledMarketplaces
): Promise<RegisteredMarketplace[]> {
  const { catalogClaims, addedHostNames } = settled;
  const stillProven: RegisteredMarketplace[] = [];
  for (const registration of settled.marketplaces) {
    const fresh = catalogClaims.find((claim) => claim.hostName === registration.hostName);
    const proof = await nativeCatalogProof(run, registration.hostName, fresh);
    if (judgeRegistration({ intent: "register", ...proof }).outcome === "refuse") continue;
    stillProven.push(registration);
    if (!addedHostNames.has(registration.hostName))
      bestEffortNativeCall(
        () => run.activator.upgradeMarketplaces(registration.hostName),
        skippedWarning(`upgrade marketplace '${registration.hostName}'`),
        (message) => warnRegistration(run, message)
      );
  }
  return stillProven;
}

/** A host enables a ref once and keeps its installed copy through a catalogue move: the host's own
 * list names the copies now differing from the catalogue, and its own update verb brings them up. */
async function updateRefsDifferingFromCatalog(
  run: RegistrationRun,
  scope: Scope,
  ownedRefs: readonly string[]
): Promise<void> {
  const differing = await run.activator.refsDifferingFromCatalog(scope, run.projectRoot);
  for (const ref of ownedRefs.filter((owned) => differing?.includes(owned) === true))
    bestEffortNativeCall(
      () => run.activator.updatePlugin(ref, scope),
      skippedWarning(`update plugin '${ref}'`),
      (message) => warnRegistration(run, message)
    );
}
