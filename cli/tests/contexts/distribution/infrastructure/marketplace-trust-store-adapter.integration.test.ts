import { chmod, mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MarketplaceTrustStoreAdapter } from "../../../../src/contexts/distribution/infrastructure/marketplace-trust-store-adapter.js";
import type { PluginSource } from "../../../../src/shared/domain/plugin/source.js";
import { JsonParseError } from "../../../../src/shared/domain/shared.error.js";
import { machinePrivateStorage } from "../../../shared/testing/machine-private-storage.builder.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

const githubSource: PluginSource = { kind: "github", repo: "owner/repo" };
const posix = process.platform === "win32" ? it.skip : it;

// The port's cases run in `marketplace-trust-store.contract`; here, the file it is written to.
describe("storing trusted marketplace sources", () => {
  let projectRoot: string;
  let store: MarketplaceTrustStoreAdapter;

  const readTrustFile = async (): Promise<{ version: number; trusted: unknown[] }> =>
    JSON.parse(
      await readFile(join(projectRoot, ".aidd", "cache", "trusted-marketplaces.json"), "utf-8")
    );

  beforeEach(async () => {
    projectRoot = await mkdtemp(join(tmpdir(), "trust-store-test-"));
    store = new MarketplaceTrustStoreAdapter(machinePrivateStorage());
  });

  afterEach(async () => {
    await removeTree(projectRoot);
  });

  it("creates the cache directory and persists the trust file", async () => {
    await store.trust(projectRoot, githubSource);

    const parsed = await readTrustFile();
    expect(parsed.version).toBe(1);
    expect(parsed.trusted).toHaveLength(1);
  });

  it("is idempotent: calling twice does not duplicate", async () => {
    await store.trust(projectRoot, githubSource);
    await store.trust(projectRoot, githubSource);

    expect((await readTrustFile()).trusted).toHaveLength(1);
  });

  const trustFile = (): string => join(projectRoot, ".aidd", "cache", "trusted-marketplaces.json");

  it("writes and reads the trust file through the private storage", async () => {
    const storage = machinePrivateStorage();
    const replace = vi.spyOn(storage, "replace");
    const read = vi.spyOn(storage, "read");
    const watchedStore = new MarketplaceTrustStoreAdapter(storage);

    await watchedStore.trust(projectRoot, githubSource);
    await watchedStore.isTrusted(projectRoot, githubSource);

    expect(replace.mock.calls.map(([path]) => path)).toEqual([trustFile()]);
    expect(read.mock.calls.map(([path]) => path)).toEqual([trustFile(), trustFile()]);
  });

  it.each(["isTrusted", "trust"] as const)(
    "%s names a trust file that is not valid JSON, with the path",
    async (action) => {
      await mkdir(join(projectRoot, ".aidd", "cache"), { recursive: true });
      await writeFile(trustFile(), "{ not json");

      const failure = await store[action](projectRoot, githubSource).catch((error) => error);

      expect(failure).toBeInstanceOf(JsonParseError);
      expect(failure).toMatchObject({ path: trustFile() });
    }
  );

  posix("leaves the trust file readable by its owner alone", async () => {
    await store.trust(projectRoot, githubSource);

    expect((await stat(trustFile())).mode & 0o777).toBe(0o600);
  });

  posix("tightens a trust file that was left with a wider mode", async () => {
    await mkdir(join(projectRoot, ".aidd", "cache"), { recursive: true });
    await writeFile(trustFile(), JSON.stringify({ version: 1, trusted: [] }));
    await chmod(trustFile(), 0o644);

    await store.trust(projectRoot, githubSource);

    expect((await stat(trustFile())).mode & 0o777).toBe(0o600);
  });
});
