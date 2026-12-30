import type { Scope } from "../../../shared/domain/scope.js";
import type { GitCatalogSource } from "../contract/verify/git-catalog-source.js";
import type { HostRefusal } from "../domain/native-refusal.js";

/** Codex and Copilot load plugins from user-global state their `plugin` verbs populate. */
export interface HostActions {
  /** Returns true when the tool's CLI binary is callable on PATH. Never throws. */
  isAvailable(): boolean;
  /** Registers a marketplace source (local path, `owner/repo[@ref]`, or git URL). Idempotent. */
  addMarketplace(source: string, scope: Scope): HostRefusal;
  /** Registers a Git catalog pinned at its ref; refuses a name already held. */
  addGitMarketplace(source: GitCatalogSource, scope: Scope): HostRefusal;
  /** Unregisters a marketplace by name, in the scope it was added to. Refuses when absent. */
  removeMarketplace(name: string, scope: Scope, options?: { force?: boolean }): HostRefusal;
  /** `"unknown"` where the tool cannot tell: left alone, it may belong to a live project. */
  registrationState(name: string): "live" | "dead" | "unknown";
  upgradeMarketplaces(name: string): HostRefusal;
  /** The enabled refs the host lists from this marketplace; `undefined` when unreadable. */
  refsInstalledFrom(name: string): readonly string[] | undefined;
  /** Idempotent. `scope` is where it is enabled; omitted, a real `claude` goes machine-wide. */
  enablePlugin(pluginRef: string, scope?: Scope): HostRefusal;
  updatePlugin(pluginRef: string, scope: Scope): HostRefusal;
  /** A host whose list carries no catalogue version names none. */
  refsDifferingFromCatalog(
    scope: Scope,
    projectRoot: string
  ): Promise<readonly string[] | undefined>;
  /** Refuses when absent; `scope` must match the enabling one: a real `claude` refuses others. */
  uninstallPlugin(pluginRef: string, scope?: Scope): HostRefusal;
}
