import { join } from "node:path";
import { tryParseJson } from "../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../shared/ports/file-writer.js";
import type { CheckEntry } from "../domain/update-notice.js";
import type { UpdateCheckCache } from "../ports/update-check-cache.js";

/** Under `cache/` with every disposable thing, so a machine-scope `clean` purges the file. */
export class UpdateCheckCacheAdapter implements UpdateCheckCache {
  constructor(
    private readonly fs: FileReader & FileWriter,
    private readonly userConfigDir: () => string
  ) {}

  async read(): Promise<CheckEntry | null> {
    // Legacy path read when the current one is empty, so no install refetches; never written.
    return (
      (await this.readAt(this.currentPath())) ??
      (await this.readAt(join(this.userConfigDir(), "update-check.json")))
    );
  }

  async write(entry: CheckEntry): Promise<void> {
    const path = this.currentPath();
    await this.fs.createDirectory(join(path, ".."));
    await this.fs.writeFile(
      path,
      JSON.stringify({ checkedAt: entry.checkedAt, latest: entry.latest })
    );
  }

  private currentPath(): string {
    return join(this.userConfigDir(), "cache", "update-check.json");
  }

  private async readAt(path: string): Promise<CheckEntry | null> {
    if (!(await this.fs.fileExists(path))) return null;
    // biome-ignore lint/plugin: a cache that cannot be read is a miss, rewritten by the next check
    try {
      const parsed = tryParseJson(await this.fs.readFile(path));
      return parsed.ok ? (parsed.value as CheckEntry) : null;
    } catch {
      return null;
    }
  }
}
