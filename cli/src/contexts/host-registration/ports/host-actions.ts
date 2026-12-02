import type { Scope } from "../../../shared/domain/scope.js";
import type { HostRefusal } from "../domain/native-refusal.js";

/** Codex and Copilot load plugins only from user-global state their own `plugin` subcommands populate; Claude enables through its `install` verb; all three drive both steps. */
export interface HostActions {
  /** Returns true when the tool's CLI binary is callable on PATH. Never throws. */
  isAvailable(): boolean;
  /** Registers a marketplace source (local path, `owner/repo[@ref]`, or git URL). Idempotent. */
  addMarketplace(source: string, scope: Scope): HostRefusal;
  /** Unregisters a marketplace by name, in the scope it was added to. Refuses when absent. */
  removeMarketplace(name: string, scope: Scope, options?: { force?: boolean }): HostRefusal;
  /** `"unknown"` where the tool offers no way to tell: callers leave it alone, it may belong to a live project elsewhere. */
  registrationState(name: string): "live" | "dead" | "unknown";
  upgradeMarketplaces(name: string): HostRefusal;
  /** The enabled refs the host lists from this marketplace; `undefined` when its list cannot be read. */
  refsInstalledFrom(name: string): readonly string[] | undefined;
  /** `scope` is where *this* plugin is enabled, not the marketplace: `"project"` by default (claude `--scope local`); omitting it makes a real `claude` choose machine-wide `"user"`. A tool with no `scopeArgs` ignores it. */
  enablePlugin(pluginRef: string, scope?: Scope): HostRefusal;
  updatePlugin(pluginRef: string, scope: Scope): HostRefusal;
  /** A host whose list carries no catalogue version names none. */
  refsDifferingFromCatalog(
    scope: Scope,
    projectRoot: string
  ): Promise<readonly string[] | undefined>;
  /** `scope` must match the one it was enabled at: a real `claude` refuses a mismatched-scope uninstall. */
  uninstallPlugin(pluginRef: string, scope?: Scope): HostRefusal;
}
