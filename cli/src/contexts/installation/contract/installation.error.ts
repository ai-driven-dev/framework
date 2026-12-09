import type { Scope } from "../../../shared/domain/scope.js";
import { AiddError } from "../../../shared/domain/shared.error.js";

export class ActiveMachineDependentsError extends AiddError {
  readonly code = "active-machine-dependents";
  constructor(
    readonly target: string,
    readonly projects: readonly string[]
  ) {
    super();
  }
}

export class AiddFilesDetectedError extends AiddError {
  readonly code = "aidd-files-detected";
}

export class AlreadyInitializedError extends AiddError {
  readonly code = "already-initialized";
  /** `update` upgrades what is there; `clean-then-setup` is the way back to nothing. */
  constructor(readonly remedy: "update" | "clean-then-setup" = "update") {
    super();
  }
}

/** A hook entry or script is not what the install recorded: removing or replacing it is refused. */
export class ProjectHooksEditedError extends AiddError {
  readonly code = "project-hooks-edited";
  constructor(readonly detail: string) {
    super();
  }
}

/** A user-scope plugin cannot be rebuilt: the shared framework source it is built from is gone. */
export class SharedSourceUnregisteredError extends AiddError {
  readonly code = "shared-source-unregistered";
  constructor(readonly detail: string) {
    super();
  }
}

/** `reinstall` is the scope to set up again once the file is deleted; absent, the CLI is behind. */
export class UnsupportedManifestVersionError extends AiddError {
  readonly code = "unsupported-manifest-version";
  constructor(
    readonly detail: string,
    readonly reinstall?: Scope
  ) {
    super();
  }
}

export class DuplicatePluginError extends AiddError {
  readonly code = "duplicate-plugin";
  constructor(readonly pluginName: string) {
    super();
  }
}

export class InvalidManifestDataError extends AiddError {
  readonly code = "invalid-manifest-data";
  constructor(readonly detail?: string) {
    super();
  }
}

export class InvalidManifestToolIdError extends AiddError {
  readonly code = "invalid-manifest-tool-id";
  constructor(readonly key: string) {
    super();
  }
}

export class InvalidPluginScopeError extends AiddError {
  readonly code = "invalid-plugin-scope";
  constructor(
    readonly toolId: string,
    readonly requested: Scope,
    readonly supported: Scope
  ) {
    super();
  }
}

// Not `InvalidPluginScopeError`: a manifest integrity failure, `scope` missing or invalid.
export class MalformedPluginScopeError extends AiddError {
  readonly code = "malformed-plugin-scope";
  constructor(
    readonly pluginName: string,
    readonly scope: unknown
  ) {
    super();
  }
}

/** A v8 manifest's first v9 save failed; the v8 document stays until such a save completes. */
export class ManifestMigrationError extends AiddError {
  readonly code = "manifest-migration-failed";
  constructor(
    readonly path: string,
    readonly detail: string
  ) {
    super();
  }
}

export type ManifestUnavailableCode = "manifest-missing" | "manifest-corrupted";

/** `detail` is where a corrupted manifest is wrong and `path` the file to delete. */
export class ManifestUnavailableError extends AiddError {
  readonly detail: string | undefined;
  readonly path: string | undefined;
  constructor(
    readonly code: ManifestUnavailableCode,
    options?: ErrorOptions & { readonly detail?: string; readonly path?: string }
  ) {
    super(options);
    this.detail = options?.detail;
    this.path = options?.path;
  }
}

/** A project's manifest file exists and cannot be read; `reason` is the system's code for why. */
export class ManifestUnreadableError extends AiddError {
  readonly code = "manifest-unreadable";
  constructor(
    readonly path: string,
    readonly reason: string,
    options?: ErrorOptions
  ) {
    super(options);
  }
}

export class MissingPluginMetadataError extends AiddError {
  readonly code = "missing-plugin-metadata";
}

export class PluginNotFoundError extends AiddError {
  readonly code = "plugin-not-found";
  constructor(readonly pluginName: string) {
    super();
  }
}

export class ProjectScopeUnsupportedError extends AiddError {
  readonly code = "cursor-project-scope-unsupported";
}

export class ToolNotInstalledError extends AiddError {
  readonly code = "tool-not-installed";
  constructor(
    readonly toolId: string,
    readonly context?: string
  ) {
    super();
  }
}

export class UnresolvableUserScopeError extends AiddError {
  readonly code = "unresolvable-user-scope";
  constructor(readonly toolId: string) {
    super();
  }
}

export class InvalidPluginModeConfigError extends AiddError {
  readonly code = "invalid-plugin-mode-config";
  constructor(readonly detail: string) {
    super();
  }
}

export class InvalidSetupToolIdError extends AiddError {
  readonly code = "invalid-setup-tool-id";
  constructor(
    readonly id: string,
    readonly validIds: readonly string[]
  ) {
    super();
  }
}

export class UserScopeIdeToolsError extends AiddError {
  readonly code = "user-scope-ide-tools";
  constructor(readonly ideTools: readonly string[]) {
    super();
  }
}

export class UserScopeNoToolsError extends AiddError {
  readonly code = "user-scope-no-tools";
}

export class UserScopePluginModeError extends AiddError {
  readonly code = "user-scope-plugin-mode";
}

export class UserScopeUnsupportedAiToolsError extends AiddError {
  readonly code = "user-scope-unsupported-ai-tools";
  constructor(readonly aiTools: readonly string[]) {
    super();
  }
}

/** Tier models were named for a host that runs no provider: they have nothing to apply to. */
export class ModelsWithoutProviderError extends AiddError {
  readonly code = "models-without-provider";
  constructor(readonly host: string) {
    super();
  }
}

export class UnsupportedAgentProviderError extends AiddError {
  readonly code = "unsupported-agent-provider";
  constructor(readonly host: string) {
    super();
  }
}
