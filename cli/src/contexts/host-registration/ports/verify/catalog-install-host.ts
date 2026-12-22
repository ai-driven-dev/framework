import type { Scope } from "../../../../shared/domain/scope.js";
import type { GitCatalogSource } from "../../contract/verify/git-catalog-source.js";
import type { HostRefusal } from "../../domain/native-refusal.js";

/** What a host's own CLI is asked to prove an install from a Git catalog: add it at a ref, install
 * its plugins, and say which version of each it holds. */
export interface CatalogInstallHost {
  /** Returns true when the host's CLI binary is callable on PATH. Never throws. */
  isAvailable(): boolean;
  /** Registers the catalog pinned at its ref. */
  addGitMarketplace(source: GitCatalogSource, scope: Scope): HostRefusal;
  /** Installs and enables a plugin referenced as `<plugin>@<marketplace>`. */
  enablePlugin(ref: string, scope: Scope): HostRefusal;
  /** The version of each enabled plugin the host lists from this marketplace, by
   * `<plugin>@<marketplace>`; `undefined` when its list cannot be read. */
  installedVersionsFrom(name: string): ReadonlyMap<string, string> | undefined;
}
