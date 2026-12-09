import { type SpawnSyncReturns, spawnSync } from "node:child_process";
import { AuthenticationError } from "../../../shared/domain/shared.error.js";
import { GhCliError } from "../contract/auth.error.js";
import type { CliAuthProvider } from "../ports/cli-auth-provider.js";

function failTokenRead(result: SpawnSyncReturns<string>): never {
  const detail = result.stderr?.trim() ?? "";
  if (detail.includes("unknown command")) {
    throw new GhCliError(
      'gh CLI is too old to support "gh auth token". Install the latest version from https://cli.github.com'
    );
  }
  throw new GhCliError(
    detail
      ? `gh auth token failed: ${detail}`
      : `gh auth token exited with code ${result.status ?? "unknown"}`
  );
}

/** How long each gh call may take before it is given up on. */
export interface GhTimeouts {
  readonly tokenMs: number;
  readonly loginMs: number;
}

export const DEFAULT_GH_TIMEOUTS: GhTimeouts = { tokenMs: 3000, loginMs: 5000 };

export class GhCliAdapter implements CliAuthProvider {
  constructor(private readonly timeouts: GhTimeouts = DEFAULT_GH_TIMEOUTS) {}

  read(): string | null {
    const result = spawnSync("gh", ["auth", "token"], {
      timeout: this.timeouts.tokenMs,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    });

    if (result.error) {
      // gh not found in PATH
      return null;
    }

    if (result.status !== 0) failTokenRead(result);

    return result.stdout.trim() || null;
  }

  async verify(): Promise<string> {
    const result = spawnSync("gh", ["api", "user", "--jq", ".login"], {
      timeout: this.timeouts.loginMs,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (result.error || result.status !== 0) {
      throw new AuthenticationError("gh CLI");
    }
    const login = result.stdout.trim();
    if (!login) throw new AuthenticationError("gh CLI");
    return login;
  }
}
