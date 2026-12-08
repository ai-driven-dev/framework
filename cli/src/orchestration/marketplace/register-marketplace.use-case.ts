import type { EnsureFrameworkMarketplace } from "../../contexts/distribution/application/ensure-framework-marketplace.use-case.js";
import type { FrameworkSource } from "../../contexts/distribution/contract/framework-source.js";
import type { RecordSourceReference } from "../../contexts/machine-claims/application/shared-source/record-source-reference.use-case.js";
import type { Scope } from "../../shared/domain/scope.js";
import type { Environment } from "../../shared/ports/environment.js";
import type { RefreshMarketplaces } from "./refresh-marketplaces.use-case.js";

export interface RegisterMarketplaceRequest {
  projectRoot: string;
  scope?: Scope;
  source: FrameworkSource | null;
}

export interface RegisterMarketplaceDeps {
  readonly ensure: EnsureFrameworkMarketplace;
  readonly recordReference: RecordSourceReference;
  readonly refresh: Pick<RefreshMarketplaces, "execute">;
  readonly environment: Environment;
}

/** The claim on the shared source comes back unrecorded: setup records it once nothing refused. */
export class RegisterMarketplace {
  constructor(private readonly deps: RegisterMarketplaceDeps) {}

  async execute(command: RegisterMarketplaceRequest): Promise<(() => Promise<void>) | undefined> {
    const { projectRoot, source } = command;
    if (source === null) return undefined;
    const marketplace = await this.deps.ensure.execute({ projectRoot, source });
    if (this.deps.environment.get("AIDD_SKIP_MARKETPLACE_REFRESH") !== "1")
      await this.deps.refresh.execute({ projectRoot });
    // `--scope user` leaves no project manifest for `clean` to decrement this claim from.
    if (command.scope === "user") return undefined;
    return () => this.deps.recordReference.execute({ projectRoot, marketplace });
  }
}
