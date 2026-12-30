import { cp, mkdir, readdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createTestEnv } from "../../../shared/testing/cli-sandbox.builder.js";
import { runInProcess } from "../../../shared/testing/in-process-cli.builder.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";
import { FRAMEWORK_REAL, setupFromFixture } from "../../testing/fixture-setup.builder.js";
import { readJson } from "../../testing/project-state.builder.js";

type Machine = Awaited<ReturnType<typeof createTestEnv>>;

const machines: Machine[] = [];

async function machine(prefix: string): Promise<Machine> {
  const created = await createTestEnv(prefix);
  machines.push(created);
  return created;
}

afterEach(async () => {
  await Promise.all(machines.splice(0).map((m) => m.cleanup()));
});

const aidd = (args: string[], cwd: string, home: string) => runInProcess(args, { cwd, home });

async function exists(path: string): Promise<boolean> {
  return await stat(path)
    .then(() => true)
    .catch(() => false);
}

/** The pre-migration shape no code writes: a project entry, its build, an unaware registry. */
async function seedPreMigrationState(projectDir: string, home: string): Promise<void> {
  const userConfigDir = join(home, ".config", "aidd");
  const builtRoot = join(userConfigDir, "cache", "built");
  const [version] = await readdir(builtRoot);
  if (version === undefined) throw new Error("setup did not build the shared source");
  const sharedBuiltClaude = join(builtRoot, version, "aidd-framework", "claude");
  const projectCacheClaude = join(
    projectDir,
    ".aidd",
    "cache",
    "built",
    "aidd-framework",
    "claude"
  );
  await mkdir(join(projectDir, ".aidd", "cache", "built", "aidd-framework"), { recursive: true });
  await cp(sharedBuiltClaude, projectCacheClaude, { recursive: true });

  await writeFile(
    join(userConfigDir, "marketplaces.json"),
    JSON.stringify({ version: 1, marketplaces: [] }, null, 2)
  );
  await rm(join(userConfigDir, "references.json"), { force: true });

  await writeFile(
    join(projectDir, ".aidd", "marketplaces.json"),
    JSON.stringify(
      {
        version: 1,
        marketplaces: [
          {
            name: "aidd-framework",
            source: { kind: "local", path: FRAMEWORK_REAL },
            scope: "project",
            addedAt: "2020-01-01T00:00:00.000Z",
          },
        ],
      },
      null,
      2
    )
  );
}

/** A clone lacks `.aidd/cache/`: stripping it makes the copy a faithful fresh `git clone`. */
async function cloneProjectWithoutCache(sourceDir: string, destDir: string): Promise<void> {
  await cp(sourceDir, destDir, { recursive: true });
  await removeTree(join(destDir, ".aidd", "cache"));
}

describe("sync in a project installed before the shared source", () => {
  it("moves the registry entry to user scope, keeps this project's own stale cache while claude's binary stays off PATH, and warns why", async () => {
    const env = await machine("sync-migrates-project-scope");
    const setupResult = await aidd(
      setupFromFixture("claude", "none"),
      env.projectDir,
      env.fakeHome
    );
    expect(setupResult.exitCode, setupResult.stderr).toBe(0);
    await seedPreMigrationState(env.projectDir, env.fakeHome);
    const userConfigDir = join(env.fakeHome, ".config", "aidd");
    const projectCacheDir = join(env.projectDir, ".aidd", "cache", "built", "aidd-framework");
    expect(
      ((await readJson(join(userConfigDir, "marketplaces.json"))).marketplaces as unknown[]).length
    ).toBe(0);
    expect(await exists(projectCacheDir)).toBe(true);

    const syncResult = await aidd(["sync"], env.projectDir, env.fakeHome);

    expect(syncResult.exitCode).toBe(0);
    expect(syncResult.stderr).toContain(
      "claude: the plugin will not load until the claude CLI has run."
    );
    const userMarketplaces = await readJson(join(userConfigDir, "marketplaces.json"));
    const migrated = (userMarketplaces.marketplaces as Array<{ name: string; scope: string }>).find(
      (m) => m.name === "aidd-framework"
    );
    expect(migrated?.scope).toBe("user");
    const projectMarketplaces = await readJson(join(env.projectDir, ".aidd", "marketplaces.json"));
    expect(
      (projectMarketplaces.marketplaces as Array<{ name: string }>).some(
        (m) => m.name === "aidd-framework"
      )
    ).toBe(false);
    // claude's binary never ran here, so its registration never left this cache.
    expect(await exists(projectCacheDir)).toBe(true);
    expect(syncResult.stderr).toContain("pre-migration framework cache kept");
    const doctorResult = await aidd(["doctor"], env.projectDir, env.fakeHome);
    expect(doctorResult.exitCode).toBe(0);
    expect(doctorResult.stdout + doctorResult.stderr).not.toContain("aidd sync");
  });
});

describe("sync on a machine that never ran setup", () => {
  it("registers the shared marketplace without inventing a host-source reference when activation is unavailable", async () => {
    const origin = await machine("machine-scope-sync-origin");
    const clone = await machine("machine-scope-sync-clone");
    const setupResult = await aidd(
      setupFromFixture("claude", "none"),
      origin.projectDir,
      origin.fakeHome
    );
    expect(setupResult.exitCode, setupResult.stderr).toBe(0);
    // A second machine's first checkout: its user config dir has never run `setup`.
    await cloneProjectWithoutCache(origin.projectDir, clone.projectDir);

    const syncResult = await aidd(["sync"], clone.projectDir, clone.fakeHome);

    expect(syncResult.exitCode).toBe(0);
    // No drivable tool binary on PATH: the marketplace registers but the plugin will not load yet.
    expect(syncResult.stderr).toContain(
      "claude: the plugin will not load until the claude CLI has run."
    );
    const marketplaces = await readJson(
      join(clone.fakeHome, ".config", "aidd", "marketplaces.json")
    );
    const names = (marketplaces.marketplaces as Array<{ name: string }>).map((m) => m.name);
    expect(names).toContain("aidd-framework");
    await expect(
      readFile(join(clone.fakeHome, ".config", "aidd", "references.json"))
    ).rejects.toMatchObject({ code: "ENOENT" });
  });
});

describe("a second project's setup on a machine that already registered the source", () => {
  it("adds its own reference, never replacing the first", async () => {
    const first = await machine("machine-scope-shared-home-first");
    const second = await machine("machine-scope-shared-home-second");
    // Both projects share the first one's home: the second `setup` must count two claims.
    const firstSetup = await aidd(
      setupFromFixture("claude", "none"),
      first.projectDir,
      first.fakeHome
    );
    expect(firstSetup.exitCode, firstSetup.stderr).toBe(0);

    const secondSetup = await aidd(
      setupFromFixture("claude", "none"),
      second.projectDir,
      first.fakeHome
    );
    expect(secondSetup.exitCode, secondSetup.stderr).toBe(0);

    const references = await readJson(join(first.fakeHome, ".config", "aidd", "references.json"));
    const allProjectRoots = Object.values(references).flat() as string[];
    expect(allProjectRoots).toContain(await realpath(first.projectDir));
    expect(allProjectRoots).toContain(await realpath(second.projectDir));
    expect(allProjectRoots).toHaveLength(2);
  });
});
