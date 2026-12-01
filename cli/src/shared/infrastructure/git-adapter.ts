import { execFile as execFileCallback, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import { errorMessage } from "../domain/describe-error.js";
import type { GitOptions, GitRun, GitRunner } from "../ports/git-runner.js";

const execFile = promisify(execFileCallback);

/** The variables git reads for itself that a person sets to reach a remote: how to speak ssh, which
 * proxy and which certificates to trust. Every other `GIT_` variable points git at a repository,
 * an index, a configuration, an identity or a password dialog: a hook or a CI step exports them,
 * and they would make git answer for another repository or wait on a person. */
const KEPT_TRANSPORT = new Set([
  "GIT_SSH",
  "GIT_SSH_COMMAND",
  "GIT_SSH_VARIANT",
  "GIT_PROXY_COMMAND",
  "GIT_HTTP_PROXY_AUTHMETHOD",
  "GIT_SSL_CAINFO",
  "GIT_SSL_CAPATH",
]);

/** What no run may wait on a person for: git's own prompts on the terminal, the dialogs of a
 * password program (`core.askPass`, `GIT_ASKPASS`), the interactive window of Git Credential
 * Manager and the password dialog ssh opens through `SSH_ASKPASS`. Not suppressed: ssh asking on
 * the terminal for a key passphrase or a host key, which only ssh can be told not to do. */
const NEVER_ASK = {
  GIT_TERMINAL_PROMPT: "0",
  GCM_INTERACTIVE: "never",
  SSH_ASKPASS_REQUIRE: "never",
};

/** What a run with no `userConfig` reads of the machine: no global or system configuration, no
 * global or system attributes (the `core.attributesFile` default under the config home). */
const WITHOUT_MACHINE = {
  env: { GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_ATTR_NOSYSTEM: "1" },
  config: [["core.attributesFile", "/dev/null"]],
} as const;

/** Configuration given to git through its environment, which no file of the person overrides. The
 * entries follow the `GIT_CONFIG_COUNT` the caller already carries, so both reach git. */
function configurationEnvironment(
  pairs: readonly (readonly [string, string])[],
  callerCount: number
): NodeJS.ProcessEnv {
  return {
    GIT_CONFIG_COUNT: String(callerCount + pairs.length),
    ...Object.fromEntries(
      pairs.flatMap(([key, value], index) => [
        [`GIT_CONFIG_KEY_${callerCount + index}`, key],
        [`GIT_CONFIG_VALUE_${callerCount + index}`, value],
      ])
    ),
  };
}

/** What git runs under: `ambient` less every `GIT_` variable but the transport ones, matched on the
 * upper-cased name as Windows does. Never a prompt, whatever the caller adds; the configuration of
 * the machine only when asked for. */
export function gitEnvironment(
  ambient: NodeJS.ProcessEnv,
  options: GitOptions = {}
): NodeJS.ProcessEnv {
  const machine = options.userConfig === true ? { env: {}, config: [] } : WITHOUT_MACHINE;
  return {
    ...Object.fromEntries(
      Object.entries(ambient).filter(([key]) => {
        const name = key.toUpperCase();
        return !name.startsWith("GIT_") || KEPT_TRANSPORT.has(name);
      })
    ),
    ...machine.env,
    ...options.env,
    ...NEVER_ASK,
    ...configurationEnvironment(
      [["core.askPass", ""], ...machine.config],
      Number(options.env?.GIT_CONFIG_COUNT ?? 0)
    ),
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
