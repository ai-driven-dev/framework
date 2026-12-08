export interface GitOptions {
  /** Added over the environment git runs under, and winning over it except for the prompts, which
   * stay off. The runner's own configuration entries follow the caller's `GIT_CONFIG_COUNT`
   * ones. The one way in for an index file, a credential or a test's redirect. */
  readonly env?: NodeJS.ProcessEnv;
  /** Lets git read the configuration of the machine: a credential helper, an identity, an
   * `insteadOf`, the `safe.directory` of a repository another user owns. Off, git reads none. */
  readonly userConfig?: boolean;
}

export interface GitRun {
  readonly status: number;
  readonly stdout: string;
}

/** Every git call of the CLI. The runner owns the environment git runs under, so what the
 * process happens to export never decides what git does. */
export interface GitRunner {
  /** Waits for git. A git that cannot be started is thrown; one that answers with a failure is a
   * result, for the caller to read. */
  runSync(cwd: string, args: readonly string[], options?: GitOptions): GitRun;
  /** Awaits git and answers what it printed, without its trailing newline. A failure is thrown as
   * what git said on its error output, which may carry the address it was given: the caller owns
   * what it shows. */
  run(cwd: string, args: readonly string[], options?: GitOptions): Promise<string>;
}
