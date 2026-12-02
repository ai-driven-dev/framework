/** A help, not an authority: an entry whose `projectRoot` is gone is ignored. */
export interface UserSourceReferences {
  /** A project holds at most one version at a time; idempotent under the same version. */
  addReference(version: string, projectRoot: string): Promise<void>;

  /** Never asks which version: the running CLI's is not the one this project registered under. */
  removeReference(projectRoot: string): Promise<void>;

  /** Across versions, deduplicated, existing paths only: no single `projectRoot` to key off. */
  listAllReferencingProjects(): Promise<readonly string[]>;
}
