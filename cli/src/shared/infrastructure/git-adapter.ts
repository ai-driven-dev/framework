import { execFile as execFileCallback, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import { errorMessage } from "../domain/describe-error.js";
import type { GitOptions, GitRun, GitRunner } from "../ports/git-runner.js";

const execFile = promisify(execFileCallback);

/** The variables git reads for itself that a person sets to reach a remote: how to speak ssh, how
 * to ask for a password, which proxy and which certificates to trust. Every other `GIT_` variable
 * points git at a repository, an index, a configuration or a prompt: a hook or a CI step exports
 * them, and they would make git answer for another repository. */
const KEPT_TRANSPORT = new Set([
  "GIT_SSH",
  "GIT_SSH_COMMAND",
  "GIT_SSH_VARIANT",
  "GIT_ASKPASS",
  "GIT_PROXY_COMMAND",
  "GIT_HTTP_PROXY_AUTHMETHOD",
  "GIT_SSL_CAINFO",
  "GIT_SSL_CAPATH",
]);

const WITHOUT_MACHINE_CONFIG = { GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

/** What git runs under: `ambient` less every repository-pointing `GIT_` variable. Never a prompt,
 * whatever the caller adds; the machine's configuration only when asked for. */
export function gitEnvironment(
  ambient: NodeJS.ProcessEnv,
  options: GitOptions = {}
): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(
      Object.entries(ambient).filter(([key]) => !key.startsWith("GIT_") || KEPT_TRANSPORT.has(key))
    ),
    ...(options.userConfig === true ? {} : WITHOUT_MACHINE_CONFIG),
    ...options.env,
    GIT_TERMINAL_PROMPT: "0",
  };
}

/** Runs the `git` binary. The composition root hands it the process environment. */
export class GitAdapter implements GitRunner {
  constructor(private readonly ambient: NodeJS.ProcessEnv) {}

  runSync(cwd: string, args: readonly string[], options: GitOptions = {}): GitRun {
    const result = spawnSync("git", [...args], {
      cwd,
      env: gitEnvironment(this.ambient, options),
      encoding: "utf8",
      shell: false,
      // A limit: only Windows opens the console window this hides (Node `child_process` docs).
      windowsHide: true,
    });
    if (result.error !== undefined) {
      throw new Error(`git could not be run in ${cwd}: ${result.error.message}`);
    }
    return { status: result.status ?? 1, stdout: result.stdout };
  }

  async run(cwd: string, args: readonly string[], options: GitOptions = {}): Promise<string> {
    try {
      const { stdout } = await execFile("git", [...args], {
        cwd,
        env: gitEnvironment(this.ambient, options),
        windowsHide: true,
      });
      return stdout.trim();
    } catch (error) {
      throw new Error(failureOf(error), { cause: error });
    }
  }
}

function failureOf(error: unknown): string {
  const stderr = String(Reflect.get(Object(error), "stderr")).trim();
  return stderr === "" ? errorMessage(error) : stderr;
}
