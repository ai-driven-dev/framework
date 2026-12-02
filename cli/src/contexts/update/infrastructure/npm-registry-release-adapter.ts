import type { HttpGet } from "../../../shared/ports/http-get.js";
import type { Logger } from "../../../shared/ports/logger.js";
import type { ReleaseLister } from "../../../shared/ports/release-lister.js";
import { FrameworkResolutionError } from "../contract/update.error.js";
import { CLI_PACKAGE } from "../domain/package-manager.js";
import type { CliRelease, CliReleaseSource } from "../ports/cli-release-source.js";

// release-please tags this package per component, `cli-v<semver>`, never the root marketplace's bare `v<semver>`; a wrong tag costs the changelog silently, since `fetchChangelog` swallows a missing release.
const CLI_REPO = "ai-driven-dev/framework";
const CLI_TAG_PREFIX = "cli-v";
const DEFAULT_NPM_REGISTRY_BASE = "https://registry.npmjs.org";

function readString(body: unknown, key: string): string | null {
  const value = (body as Record<string, unknown> | null | undefined)?.[key];
  return typeof value === "string" ? value : null;
}

interface NpmRegistryReleaseConfig {
  npmRegistryBase?: string;
  logger?: Logger;
}

export class NpmRegistryReleaseAdapter implements CliReleaseSource {
  private readonly npmRegistryBase: string;
  private readonly logger: Logger | undefined;

  constructor(
    private readonly http: HttpGet,
    private readonly releases: Pick<ReleaseLister, "readReleaseBody">,
    config: NpmRegistryReleaseConfig = {}
  ) {
    this.npmRegistryBase = config.npmRegistryBase ?? DEFAULT_NPM_REGISTRY_BASE;
    this.logger = config.logger;
  }

  async fetchLatestRelease(): Promise<CliRelease> {
    const version = await this.resolveLatestVersion();
    return { version, changelog: await this.fetchChangelog(version) };
  }

  // npm, not GitHub: it is what `npm install -g` pulls from, and is reachable without a token.
  private async resolveLatestVersion(): Promise<string> {
    const url = `${this.npmRegistryBase}/-/package/${CLI_PACKAGE}/dist-tags`;
    try {
      // npm returns 406 for the client's default GitHub Accept: request plain JSON.
      const response = await this.http.get(url, { accept: "application/json" });
      const latest = readString(response.body, "latest");
      if (latest === null) {
        throw new FrameworkResolutionError(`Unexpected npm registry response from ${url}`);
      }
      return latest;
    } catch (err) {
      if (err instanceof FrameworkResolutionError) throw err;
      throw new FrameworkResolutionError(
        `Could not resolve the latest CLI version from ${url}: `,
        err
      );
    }
  }

  // Best-effort: a private repo without a token reads as no release, swallowed.
  private async fetchChangelog(version: string): Promise<string | null> {
    // biome-ignore lint/plugin: the changelog is optional and the failure is logged
    try {
      return await this.releases.readReleaseBody(CLI_REPO, `${CLI_TAG_PREFIX}${version}`);
    } catch (err) {
      this.logger?.debug("Changelog unavailable: ", err);
      return null;
    }
  }
}
