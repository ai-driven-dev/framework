export interface CliInstaller {
  /** Answers the path of the binary that was replaced. */
  install(): string;
}
