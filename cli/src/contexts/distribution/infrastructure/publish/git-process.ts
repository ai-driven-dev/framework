import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
import { errorMessage } from "../../../../shared/domain/describe-error.js";
import { CatalogRemoteError } from "../../contract/distribution.error.js";
import { scrubCredentials } from "../../domain/inject-token.model.js";

const execFile = promisify(execFileCallback);

/** What `git` runs in and with. */
export interface GitProcess {
  readonly cwd: string;
  readonly env: NodeJS.ProcessEnv;
}

/** Runs `git`, and says a failure as a `CatalogRemoteError` without the credential it ran with. */
export async function runGit(run: GitProcess, args: readonly string[]): Promise<string> {
  try {
    const { stdout } = await execFile("git", [...args], { cwd: run.cwd, env: run.env });
    return stdout.trim();
  } catch (error) {
    throw new CatalogRemoteError(scrubCredentials(failureOf(error)));
  }
}

function failureOf(error: unknown): string {
  const stderr = error instanceof Error && "stderr" in error ? String(error.stderr).trim() : "";
  return stderr === "" ? errorMessage(error) : stderr;
}
