export interface ReleaseLister {
  /** The root release rule is distribution's (`rootReleaseTags`). */
  listReleaseTags(repo: string): Promise<string[]>;

  /** `null` when the repository has no such release or a release without notes. */
  readReleaseBody(repo: string, tag: string): Promise<string | null>;
}
