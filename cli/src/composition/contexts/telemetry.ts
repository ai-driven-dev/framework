import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { LoadConsentLog } from "../../contexts/telemetry/application/consent/load-consent-log.use-case.js";
import { DeclareOnBranch } from "../../contexts/telemetry/application/declaration/declare-on-branch.use-case.js";
import {
  DeclareTask,
  sessionBindingOf,
} from "../../contexts/telemetry/application/declaration/declare-task.use-case.js";
import { ParseTaskFlags } from "../../contexts/telemetry/application/declaration/parse-task-flags.use-case.js";
import { ReadCurrentBranch } from "../../contexts/telemetry/application/declaration/read-current-branch.use-case.js";
import { DirectoryResolver } from "../../contexts/telemetry/application/directory-resolver.use-case.js";
import { FindConsentedRepository } from "../../contexts/telemetry/application/find-consented-repository.use-case.js";
import { ForgetTelemetry } from "../../contexts/telemetry/application/forget/forget-telemetry.use-case.js";
import { ReadRememberedClones } from "../../contexts/telemetry/application/forget/read-remembered-clones.use-case.js";
import { CheckIdentity } from "../../contexts/telemetry/application/identity/check-identity.use-case.js";
import { DecideIdentity } from "../../contexts/telemetry/application/identity/decide-identity.use-case.js";
import { ManageIdentity } from "../../contexts/telemetry/application/identity/manage-identity.use-case.js";
import { ParseIdentityFlags } from "../../contexts/telemetry/application/identity/parse-identity-flags.use-case.js";
import { ProposeIdentity } from "../../contexts/telemetry/application/identity/propose-identity.use-case.js";
import { IngestUsage } from "../../contexts/telemetry/application/ingest-usage.use-case.js";
import {
  currentBindingOf,
  ReadTelemetryStatus,
} from "../../contexts/telemetry/application/read-telemetry-status.use-case.js";
import { ReadUsage } from "../../contexts/telemetry/application/read-usage.use-case.js";
import { CheckFilterValue } from "../../contexts/telemetry/application/report/check-filter-value.use-case.js";
import { ParseReportFlags } from "../../contexts/telemetry/application/report/parse-report-flags.use-case.js";
import { ReadDeclaredBindings } from "../../contexts/telemetry/application/report/read-declared-bindings.use-case.js";
import { ReportUsage } from "../../contexts/telemetry/application/report/report-usage.use-case.js";
import { RequestReport } from "../../contexts/telemetry/application/report/request-report.use-case.js";
import { resolutionRunOf } from "../../contexts/telemetry/application/resolution-run.js";
import { SnapshotBindings } from "../../contexts/telemetry/application/snapshot-bindings.use-case.js";
import { CheckTelemetryOn } from "../../contexts/telemetry/application/switch/check-telemetry-on.use-case.js";
import { DisableTelemetry } from "../../contexts/telemetry/application/switch/disable-telemetry.use-case.js";
import { EnableTelemetry } from "../../contexts/telemetry/application/switch/enable-telemetry.use-case.js";
import { GrantConsent } from "../../contexts/telemetry/application/switch/grant-consent.use-case.js";
import { ReadCloneConsent } from "../../contexts/telemetry/application/switch/read-clone-consent.use-case.js";
import { ReadTranscriptRetention } from "../../contexts/telemetry/application/switch/read-transcript-retention.use-case.js";
import { RememberOwnRoot } from "../../contexts/telemetry/application/switch/remember-own-root.use-case.js";
import { WithdrawConsent } from "../../contexts/telemetry/application/switch/withdraw-consent.use-case.js";
import { GitBranchBindingSourceAdapter } from "../../contexts/telemetry/infrastructure/git/git-branch-binding-source-adapter.js";
import { GitBranchBindingStoreAdapter } from "../../contexts/telemetry/infrastructure/git/git-branch-binding-store-adapter.js";
import { GitConsentAdapter } from "../../contexts/telemetry/infrastructure/git/git-consent-adapter.js";
import { GitRepositoryLocatorAdapter } from "../../contexts/telemetry/infrastructure/git/git-repository-locator-adapter.js";
import { GitUserSourceAdapter } from "../../contexts/telemetry/infrastructure/git/git-user-source-adapter.js";
import { ClaudeSettingsAdapter } from "../../contexts/telemetry/infrastructure/sources/claude/claude-settings-adapter.js";
import { ClaudeUsageSourceAdapter } from "../../contexts/telemetry/infrastructure/sources/claude/claude-usage-source-adapter.js";
import { codexSessionRoots } from "../../contexts/telemetry/infrastructure/sources/codex/codex-session-roots.js";
import { CodexUsageSourceAdapter } from "../../contexts/telemetry/infrastructure/sources/codex/codex-usage-source-adapter.js";
import { ConsentHistoryAdapter } from "../../contexts/telemetry/infrastructure/storage/consent/consent-history-adapter.js";
import {
  BINDINGS_LOCK_NAME,
  BindingsLockAdapter,
} from "../../contexts/telemetry/infrastructure/storage/declarations/bindings-lock-adapter.js";
import { RepositoryDeclarationsAdapter } from "../../contexts/telemetry/infrastructure/storage/declarations/repository-declarations-adapter.js";
import { SessionBindingStoreAdapter } from "../../contexts/telemetry/infrastructure/storage/declarations/session-binding-store-adapter.js";
import { BindingSnapshotStoreAdapter } from "../../contexts/telemetry/infrastructure/storage/ledger/binding-snapshot-store-adapter.js";
import { DirectoryLock } from "../../contexts/telemetry/infrastructure/storage/ledger/directory-lock.js";
import { LedgerLock } from "../../contexts/telemetry/infrastructure/storage/ledger/ledger-lock.js";
import { LeftOutAdapter } from "../../contexts/telemetry/infrastructure/storage/ledger/left-out-adapter.js";
import { ResolutionStoreAdapter } from "../../contexts/telemetry/infrastructure/storage/ledger/resolution-store-adapter.js";
import { UsageLedgerAdapter } from "../../contexts/telemetry/infrastructure/storage/ledger/usage-ledger-adapter.js";
import { MeasurementErasureAdapter } from "../../contexts/telemetry/infrastructure/storage/measurement-erasure-adapter.js";
import { PersonIdentityAdapter } from "../../contexts/telemetry/infrastructure/storage/person-identity-adapter.js";
import type { UsageSource } from "../../contexts/telemetry/ports/usage-source.js";
import {
  type EnvironmentReader,
  type HostLocation,
  resolveHomePath,
} from "../../contexts/tools/contract/home-path.js";
import type { Prompter } from "../../orchestration/ports/prompter.js";
import { ChooseIdentity } from "../../orchestration/telemetry/choose-identity.use-case.js";
import { PrivateStorageAdapter } from "../../shared/infrastructure/private-storage-adapter.js";
import type { Environment } from "../../shared/ports/environment.js";
import type { PrivateStorage } from "../../shared/ports/private-storage.js";
import { gitRunner } from "../shared.js";
import { CLAUDE_STATE_DIR } from "../tool-profiles/claude.js";
import { MACHINE_PRIVATE_STORAGE_HOST, userConfigDirOf } from "../user-config-dir.js";

/** Only the clock: no file, no process. */
export function wireTelemetryRequests() {
  return {
    parseTaskFlags: new ParseTaskFlags(),
    parseReportFlags: new ParseReportFlags(() => new Date()),
    checkTelemetryOn: new CheckTelemetryOn(new CheckIdentity()),
    checkFilterValue: new CheckFilterValue(),
    parseIdentityFlags: new ParseIdentityFlags(),
  };
}

/** `AIDD_TELEMETRY_DIR` moves it outright; else a subdirectory of the user configuration. */
export function telemetryDirOf(
  env: EnvironmentReader,
  home: string,
  joinPath: (...parts: string[]) => string = join
): string {
  const chosen = env("AIDD_TELEMETRY_DIR");
  return chosen !== undefined && chosen !== ""
    ? chosen
    : joinPath(userConfigDirOf(env, home, joinPath), "telemetry");
}

/** An empty variable is no session. */
export function declaringSessionOf(env: EnvironmentReader): string | null {
  return env("CLAUDE_CODE_SESSION_ID") || null;
}

/** Where Claude Code keeps its configuration, relocated by the variable its profile declares. */
export function claudeStateDirOf(location: HostLocation): string {
  return resolveHomePath({ ...CLAUDE_STATE_DIR, relative: "" }, location.home(), location.env);
}

/** macOS and Windows file systems answer one directory to several spellings. */
export function caseInsensitiveFileSystem(platform: NodeJS.Platform): boolean {
  return platform === "darwin" || platform === "win32";
}

/** Names what it guards in the error of a held lock; the ledger when it names nothing. */
function directoryLock(dir: string, storage: PrivateStorage, name?: string): DirectoryLock {
  return new DirectoryLock({
    dir,
    storage,
    lock: new LedgerLock(join(dir, ".lock"), name === undefined ? {} : { name }),
  });
}

function wireStores(root: string) {
  const ledgerDir = join(root, "ledger");
  const bindingsDir = join(root, "bindings");
  const storage = new PrivateStorageAdapter(MACHINE_PRIVATE_STORAGE_HOST);
  return {
    root,
    ledger: new UsageLedgerAdapter(ledgerDir, storage, {
      leftOut: new LeftOutAdapter(ledgerDir, storage),
      lock: directoryLock(ledgerDir, storage),
    }),
    resolutionStore: new ResolutionStoreAdapter(ledgerDir, storage),
    consentHistory: new ConsentHistoryAdapter(ledgerDir, storage),
    snapshotStore: new BindingSnapshotStoreAdapter(bindingsDir, storage),
    bindingsLock: new BindingsLockAdapter(directoryLock(bindingsDir, storage, BINDINGS_LOCK_NAME)),
    sessions: new SessionBindingStoreAdapter(bindingsDir, storage),
    identity: new PersonIdentityAdapter(root, storage),
  };
}

type Stores = ReturnType<typeof wireStores>;

function wireGit(stores: Stores, environment: Environment) {
  const locator = new GitRepositoryLocatorAdapter(gitRunner);
  const consents = new GitConsentAdapter(gitRunner);
  const branchSource = new GitBranchBindingSourceAdapter(gitRunner);
  return {
    locator,
    consents,
    branchSource,
    branchStore: new GitBranchBindingStoreAdapter(gitRunner),
    repositories: new FindConsentedRepository(
      locator,
      consents,
      new LoadConsentLog(stores.consentHistory),
      environment
    ),
    snapshotBindings: new SnapshotBindings({
      source: branchSource,
      store: stores.snapshotStore,
      lock: stores.bindingsLock,
      now: () => new Date(),
    }),
  };
}

type Git = ReturnType<typeof wireGit>;

const clock = {
  caseInsensitiveFileSystem: caseInsensitiveFileSystem(process.platform),
  now: () => new Date(),
};

function wireDeclaration(stores: Stores, git: Git, env: EnvironmentReader) {
  const session = { sessionId: declaringSessionOf(env), now: () => new Date() };
  return {
    declareTask: new DeclareTask({
      repositories: git.repositories,
      bindSession: sessionBindingOf(stores.sessions, stores.bindingsLock),
      branches: new DeclareOnBranch(git.branchStore, git.snapshotBindings),
      ...session,
    }),
    readTelemetryStatus: new ReadTelemetryStatus({
      repositories: git.repositories,
      bindingOf: currentBindingOf({ sessions: stores.sessions, ...session }),
      branches: new ReadCurrentBranch(git.branchStore, git.branchSource),
      sessionId: session.sessionId,
      identities: stores.identity,
    }),
  };
}

function wireMeasurement({
  stores,
  git,
  location,
  environment,
}: {
  stores: Stores;
  git: Git;
  location: HostLocation;
  environment: Environment;
}) {
  // The measured tools, registered once: a tool is one source here and nowhere else.
  const usageSources: readonly UsageSource[] = [
    new ClaudeUsageSourceAdapter(join(claudeStateDirOf(location), "projects")),
    new CodexUsageSourceAdapter({
      roots: codexSessionRoots(location.env("CODEX_HOME"), location.home()),
    }),
  ];
  const ingestUsage = new IngestUsage({
    readers: usageSources.map((source) => new ReadUsage(source)),
    ledger: stores.ledger,
    directories: new DirectoryResolver({
      consentSource: git.consents,
      store: stores.resolutionStore,
      history: stores.consentHistory,
      startRun: resolutionRunOf(git.locator, git.consents, clock),
      now: clock.now,
    }),
    snapshots: git.snapshotBindings,
    options: { environment },
  });
  const requestReport = new RequestReport(
    new ReportUsage({
      ingest: ingestUsage,
      ledger: stores.ledger,
      declared: new ReadDeclaredBindings(stores.sessions, stores.snapshotStore, stores.identity),
      locator: git.locator,
      environment,
    })
  );
  return { ingestUsage, requestReport };
}

/** Naming the person the measurement is attributed to. */
function wireIdentity(stores: Stores, prompter: Prompter, environment: Environment) {
  const manageIdentity = new ManageIdentity(stores.identity);
  const proposeIdentity = new ProposeIdentity(new GitUserSourceAdapter(gitRunner), environment);
  return {
    manageIdentity,
    proposeIdentity,
    chooseIdentity: new ChooseIdentity({
      decideIdentity: new DecideIdentity({ manageIdentity, proposeIdentity }),
      checkIdentity: new CheckIdentity(),
      prompter,
    }),
  };
}

/** Forgetting what was measured: the stores and every remembered clone. */
function forgetTelemetryOf(stores: Stores) {
  const { resolutionStore, consentHistory, ledger } = stores;
  return new ForgetTelemetry({
    erasure: new MeasurementErasureAdapter(stores.root),
    declarations: new RepositoryDeclarationsAdapter(gitRunner),
    remembered: new ReadRememberedClones(resolutionStore, consentHistory, stores.snapshotStore),
    ledger,
  });
}

function wireConsent(stores: Stores, git: Git, location: HostLocation) {
  const { locator, consents } = git;
  const { ledger, resolutionStore, consentHistory } = stores;
  const cloneConsent = new ReadCloneConsent(locator, consents);
  return {
    readTranscriptRetention: new ReadTranscriptRetention(
      new ClaudeSettingsAdapter(claudeStateDirOf(location))
    ),
    enableTelemetry: new EnableTelemetry({
      cloneConsent,
      grant: new GrantConsent({
        consents,
        writer: consents,
        history: consentHistory,
        ledger,
        newInterval: () => ({
          token: randomUUID(),
          at: clock.now(),
        }),
      }),
      roots: new RememberOwnRoot(ledger, resolutionStore, clock),
      identities: stores.identity,
    }),
    disableTelemetry: new DisableTelemetry(
      cloneConsent,
      new WithdrawConsent({
        writer: consents,
        history: consentHistory,
        ledger,
        now: clock.now,
      })
    ),
    forgetTelemetry: forgetTelemetryOf(stores),
  };
}

export function wireTelemetry(location: HostLocation, prompter: Prompter) {
  const environment: Environment = { get: location.env };
  const stores = wireStores(telemetryDirOf(location.env, location.home()));
  const git = wireGit(stores, environment);
  return {
    ...wireDeclaration(stores, git, location.env),
    ...wireMeasurement({ stores, git, location, environment }),
    ...wireIdentity(stores, prompter, environment),
    ...wireConsent(stores, git, location),
  };
}
