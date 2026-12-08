import { errorMessage } from "../../../shared/domain/describe-error.js";
import type { GitRunner } from "../../../shared/ports/git-runner.js";
import { PluginFetchError } from "../contract/distribution.error.js";
import { withoutCredentials } from "../domain/inject-token.model.js";

// Git for Windows stops at 260 characters without it, and the framework's deepest path passes that in a user's cache.
const ALLOW_LONG_PATHS = ["--config", "core.longpaths=true"];

const AUTH_ERROR_PATTERN =
  /Authentication failed|403|could not read Username|Permission denied \(publickey\)|Repository not found/i;

/** A clone to make: the URL it runs with, the URL an error may show, and where it lands. */
export interface CloneRequest {
  authUrl: string;
  displayUrl: string;
  targetDir: string;
  ref?: string;
}

/** The remote is a credential's business: the user's own git configuration is in reach. */
const REMOTE = { userConfig: true } as const;

/** A token the CLI put into the address is its own, passed to this one clone. A credential helper
 * of the person would store it on disk for every later git call: it is told to see none. */
function withoutHelperFor(authUrl: string): string[] {
  return withoutCredentials(authUrl) === authUrl ? [] : ["-c", "credential.helper="];
}

/** Clones a git remote without ever prompting, and says a failure without the credential it ran with. */
export class GitCloner {
  constructor(private readonly git: GitRunner) {}

  async cloneShallow({ authUrl, displayUrl, targetDir, ref }: CloneRequest): Promise<void> {
    const branch = ref ? ["--branch", ref] : [];
    try {
      await this.git.run(
        ".",
        [
          ...withoutHelperFor(authUrl),
          "clone",
          ...ALLOW_LONG_PATHS,
          "--depth",
          "1",
          ...branch,
          "--",
          authUrl,
          targetDir,
        ],
        REMOTE
      );
    } catch (err) {
      this.classifyAndThrow(err, displayUrl);
    }
  }

  async cloneSparse(
    { authUrl, displayUrl, targetDir, ref }: CloneRequest,
    subpath: string
  ): Promise<void> {
    const helper = withoutHelperFor(authUrl);
    try {
      await this.git.run(
        ".",
        [
          ...helper,
          "clone",
          ...ALLOW_LONG_PATHS,
          "--filter=blob:none",
          "--no-checkout",
          "--",
          authUrl,
          targetDir,
        ],
        REMOTE
      );
      await this.git.run(targetDir, [...helper, "sparse-checkout", "set", subpath], REMOTE);
      await this.git.run(targetDir, [...helper, "checkout", ref ?? "HEAD"], REMOTE);
    } catch (err) {
      this.classifyAndThrow(err, displayUrl);
    }
  }

  private classifyAndThrow(err: unknown, displayUrl: string): never {
    const msg = errorMessage(err);
    // The URL the user typed may carry their own credential; the message must not.
    const safeUrl = withoutCredentials(displayUrl);
    if (AUTH_ERROR_PATTERN.test(msg)) {
      throw new PluginFetchError(
        `Authentication failed for "${safeUrl}".`,
        safeUrl.startsWith("git@") ? "ssh-key" : "token"
      );
    }
    throw new PluginFetchError(`git clone failed for "${safeUrl}": ${withoutCredentials(msg)}`);
  }
}
