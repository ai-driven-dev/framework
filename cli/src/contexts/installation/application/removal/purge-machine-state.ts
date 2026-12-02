import {
  USER_SOURCE_REFERENCES_FILENAME,
  userBuiltCacheRoot,
} from "../../../../shared/domain/layout/aidd-layout.js";
import { whenAbsent } from "../../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../shared/ports/file-writer.js";
import type { Logger } from "../../../../shared/ports/logger.js";
import type { MachineStatePurge } from "../../ports/user-scope/user-scope-purge.js";

/** The path under `cacheRoot` when it stays inside it, else `null`. */
export type CacheCandidateResolver = (
  cacheRoot: string,
  relativeSegments: string,
  label: string
) => Promise<string | null>;

/** What a machine-scope purge asks of the machine, answered where each one lives. */
export interface MachineStateGuards {
  readonly userConfigDir: () => string;
  readonly resolveCacheCandidate: CacheCandidateResolver;
  /** The name the framework marketplace is registered under. */
  readonly frameworkMarketplaceName: string;
}

/** What PurgeMachineState is built from. */
export interface PurgeMachineStateDeps {
  readonly fs: FileReader & FileWriter;
  readonly logger: Logger;
  readonly guards: MachineStateGuards;
}

export class PurgeMachineState implements MachineStatePurge {
  constructor(private readonly deps: PurgeMachineStateDeps) {}

  async builtVersions(): Promise<readonly string[]> {
    const root = userBuiltCacheRoot(this.deps.guards.userConfigDir());
    const entries = await whenAbsent(() => this.deps.fs.listDirectory(root), null);
    if (entries === null) return [];
    const versions = new Set<string>();
    for (const entry of entries) {
      const version = entry.split("/")[0];
      if (version) versions.add(version);
    }
    return [...versions].sort();
  }

  /** Removes the whitelisted machine state. */
  async purge(): Promise<void> {
    await this.purgeWhitelistedPath("cache/built", (candidate) =>
      this.deps.fs.deleteDirectory(candidate)
    );
    // Other user marketplaces keep their registered sources; plugin fetches belong to the machine manifest being removed, whose dependents were checked before any purge.
    const frameworkSource = `cache/marketplaces/${this.deps.guards.frameworkMarketplaceName}`;
    for (const path of [frameworkSource, "cache/plugin-cache"]) {
      await this.purgeWhitelistedPath(path, (candidate) => this.deps.fs.deleteDirectory(candidate));
    }
    await this.purgeEmptyCacheShell("cache/marketplaces");
    // The self-update check cache lives in the same `cache/` directory: left behind it would keep the shell non-empty, making "leaves nothing of aidd's on the machine" false.
    await this.purgeWhitelistedPath("cache/update-check.json", (candidate) =>
      this.deps.fs.deleteFile(candidate)
    );
    await this.purgeEmptyCacheShell();
    // Where the cache was written before it moved under `cache/`; the reader still falls back to it and an older CLI may still write it.
    await this.purgeWhitelistedPath("update-check.json", (candidate) =>
      this.deps.fs.deleteFile(candidate)
    );
    await this.purgeWhitelistedPath(USER_SOURCE_REFERENCES_FILENAME, (candidate) =>
      this.deps.fs.deleteFile(candidate)
    );
  }

  /** Removed only once proven empty, with the same containment as every whitelist candidate: another marketplace or a future cache writer may still use it. */
  private async purgeEmptyCacheShell(path = "cache"): Promise<void> {
    const candidate = await this.deps.guards.resolveCacheCandidate(
      this.deps.guards.userConfigDir(),
      path,
      `user scope: ${path}`
    );
    if (candidate === null) return;
    const entries = await whenAbsent(() => this.deps.fs.listDirectory(candidate), null);
    if (entries === null) return;
    if (entries.length > 0) return;
    await this.deps.fs.deleteDirectory(candidate);
    this.deps.logger.info(`user scope: ${path} purged: ${candidate}`);
  }

  /** Never `userConfigDir()` itself, and never on a manifest's word: every whitelist entry is resolved through the containment check, against one having become a symlink. */
  private async purgeWhitelistedPath(
    path: string,
    remove: (candidate: string) => Promise<void>
  ): Promise<void> {
    const candidate = await this.deps.guards.resolveCacheCandidate(
      this.deps.guards.userConfigDir(),
      path,
      `user scope: ${path}`
    );
    if (candidate === null) return;
    await remove(candidate);
    this.deps.logger.info(`user scope: ${path} purged: ${candidate}`);
  }
}
