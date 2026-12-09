export interface RepositoryVisibility {
  /** Only a 404 means private; any other failure resolves true so a public user is never gated. */
  isRepoPublic(repo: string): Promise<boolean>;
}
