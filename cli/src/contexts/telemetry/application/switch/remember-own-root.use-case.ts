import { RememberedResolutions } from "../../domain/remembered-resolutions.js";
import { repositoryIdOf } from "../../domain/repository-identity.js";
import { cwdKey } from "../../domain/repository-resolution.js";
import type { ResolutionStore } from "../../ports/resolution-store.js";
import type { UsageLedger } from "../../ports/usage-ledger.js";
import type { ResolutionEnvironment } from "../resolution-run.js";
import type { Located } from "./read-clone-consent.use-case.js";

/** So `forget` finds the repository a declaration was made in, though no session ran there. */
/** Under the ledger's lock; a repository with no remote and no commit is not remembered. */
export class RememberOwnRoot {
  constructor(
    private readonly ledger: UsageLedger,
    private readonly resolutions: ResolutionStore,
    private readonly environment: ResolutionEnvironment
  ) {}

  execute(located: Located): Promise<void> {
    return this.ledger.exclusively(async () => {
      const repositoryId = repositoryIdOf(located);
      if (repositoryId === null || located.clone === null) return;
      const { remembered } = new RememberedResolutions(await this.resolutions.load()).remember({
        dir: cwdKey(located.root, this.environment.caseInsensitiveFileSystem),
        repositoryId,
        root: located.root,
        clone: located.clone,
        at: this.environment.now().toISOString(),
      });
      if (remembered.changed) await this.resolutions.save(remembered.sightings);
    });
  }
}
