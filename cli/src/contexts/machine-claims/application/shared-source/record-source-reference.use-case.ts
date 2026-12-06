import type { Scope } from "../../../../shared/domain/scope.js";
import { frameworkSourceIsShared } from "../../domain/shared-source-reference.model.js";
import type { UserSourceReferences } from "../../ports/user-source-references.js";
import type { ResolveReferenceRoot } from "./resolve-reference-root.use-case.js";

export interface RecordSourceReferenceRequest {
  projectRoot: string;
  marketplace: { readonly name: string; readonly scope: Scope };
}

export interface RecordSourceReferenceDeps {
  readonly resolveReferenceRoot: ResolveReferenceRoot;
  readonly currentVersion: string;
  readonly frameworkMarketplaceName: string;
  readonly userSourceReferences?: UserSourceReferences;
}

/** An absent registry skips recording rather than guessing one. */
export class RecordSourceReference {
  constructor(private readonly deps: RecordSourceReferenceDeps) {}

  // Written every time: another project may have registered the shared source first.
  async execute(command: RecordSourceReferenceRequest): Promise<void> {
    // The predicate `sync` and `clean` apply before touching `references.json`.
    const { name, scope } = command.marketplace;
    const { resolveReferenceRoot, currentVersion, frameworkMarketplaceName, userSourceReferences } =
      this.deps;
    if (!frameworkSourceIsShared(name, scope, frameworkMarketplaceName)) return;
    if (userSourceReferences === undefined) return;
    const resolvedRoot = await resolveReferenceRoot.execute(command.projectRoot);
    await userSourceReferences.addReference(currentVersion, resolvedRoot);
  }
}
