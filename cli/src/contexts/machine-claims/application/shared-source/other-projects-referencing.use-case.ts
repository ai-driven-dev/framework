import { samePathSegment } from "../../../../shared/domain/paths.model.js";
import type { UserSourceReferences } from "../../ports/user-source-references.js";

export class OtherProjectsReferencing {
  constructor(
    private readonly userSourceReferences: UserSourceReferences,
    /** The platform whose path rules decide whether two project roots are the same one. */
    private readonly platform: string
  ) {}

  /** The one denominator every caller reads. `ownRoot` must already be resolved through `ResolveReferenceRoot`. */
  async execute(ownRoot: string): Promise<readonly string[]> {
    return (await this.userSourceReferences.listAllReferencingProjects()).filter(
      (root) => !samePathSegment(root, ownRoot, this.platform)
    );
  }
}
