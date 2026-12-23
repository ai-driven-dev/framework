import type { GitCatalogSource } from "../../../../src/contexts/host-registration/contract/verify/git-catalog-source.js";
import type { HostRefusal } from "../../../../src/contexts/host-registration/domain/native-refusal.js";
import { isRefOnHost } from "../../../../src/contexts/host-registration/domain/record/host-ref.js";
import type { CatalogInstallHost } from "../../../../src/contexts/host-registration/ports/verify/catalog-install-host.js";
import type { Scope } from "../../../../src/shared/domain/scope.js";

/** A host that holds what it is told it lists, and shows it once its plugin is installed. */
export class FakeCatalogInstallHost implements CatalogInstallHost {
  readonly added: { source: GitCatalogSource; scope: Scope }[] = [];
  readonly enabled: { ref: string; scope: Scope }[] = [];
  /** How many times the host was asked what it lists. */
  listReads = 0;
  private readonly listed: ReadonlyMap<string, string>;
  private readonly available: boolean;
  private readonly refusal: HostRefusal;
  private readonly refusesOnly: "add" | "enable" | undefined;
  private readonly unreadable: boolean;

  constructor(
    options: {
      /** The version it lists for each ref, once that ref is installed. */
      listed?: ReadonlyMap<string, string>;
      available?: boolean;
      /** What it answers to an add or an install, in place of accepting. */
      refusal?: HostRefusal;
      /** The one step it refuses, when it does not refuse both. */
      refusesOnly?: "add" | "enable";
      /** Whether its list cannot be read. */
      unreadable?: boolean;
    } = {}
  ) {
    this.listed = options.listed ?? new Map();
    this.available = options.available ?? true;
    this.refusal = options.refusal;
    this.refusesOnly = options.refusesOnly;
    this.unreadable = options.unreadable ?? false;
  }

  isAvailable(): boolean {
    return this.available;
  }

  addGitMarketplace(source: GitCatalogSource, scope: Scope): HostRefusal {
    this.added.push({ source, scope });
    return this.refusesOnly === "enable" ? undefined : this.refusal;
  }

  enablePlugin(ref: string, scope: Scope): HostRefusal {
    this.enabled.push({ ref, scope });
    return this.refusesOnly === "add" ? undefined : this.refusal;
  }

  installedVersionsFrom(name: string): ReadonlyMap<string, string> | undefined {
    this.listReads += 1;
    if (this.unreadable) return undefined;
    const installed = new Set(this.enabled.map((call) => call.ref));
    return new Map(
      [...this.listed].filter(([ref]) => installed.has(ref) && isRefOnHost(ref, name))
    );
  }
}
