/** A help, not an authority: an entry whose `projectRoot` no longer exists is ignored, and an unreadable file must never block `setup`, `sync` or `clean`, so a caller it must not block reaches it through `LenientUserSourceReferences` and one that must refuse reads the port bare. */
export interface UserSourceReferences {
  /** A project holds at most one version at a time: an `aidd update` between two runs must not leave a stale claim. Idempotent under the same version. */
  addReference(version: string, projectRoot: string): Promise<void>;

  /** Never asks which version: the running CLI's is not necessarily the one this project registered under. A no-op when it held none; callers read who else references from `listAllReferencingProjects()`, not this return. */
  removeReference(projectRoot: string): Promise<void>;

  /** The one read with no single `projectRoot` to key off. */
  listAllReferencingProjects(): Promise<readonly string[]>;
}
