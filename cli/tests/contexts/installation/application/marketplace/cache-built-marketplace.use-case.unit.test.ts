import { join, resolve, sep } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { CacheBuiltMarketplace } from "../../../../../src/contexts/installation/application/marketplace/cache-built-marketplace.use-case.js";
import type {
  FrameworkBuild,
  FrameworkBuilds,
} from "../../../../../src/contexts/installation/application/marketplace/framework-builds.js";
import type {
  EnsureBuiltMarketplaceRequest,
  EnsureBuiltMarketplaceResult,
} from "../../../../../src/contexts/installation/contract/built-marketplace.js";
import type { DeclaredMarketplace } from "../../../../../src/contexts/installation/ports/marketplace-sources.js";
import {
  BUILT_CACHE_SUBDIR,
  builtMarketplaceDir,
} from "../../../../../src/shared/domain/layout/aidd-layout.js";
import { InMemoryFileAdapter } from "../../../../shared/testing/in-memory-file-adapter.fake.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";

const PROJECT = "/proj";

function makeMarketplace(): DeclaredMarketplace {
  return {
    name: "aidd-framework",
    source: { kind: "local", path: "/src/framework" },
    scope: "project",
  };
}

/** A published source: its version changes when its content does, so it can be believed. */
function makeRemoteMarketplace(): DeclaredMarketplace {
  return {
    name: "aidd-framework",
    source: { kind: "github", repo: "ai-driven-dev/framework" },
    scope: "project",
  };
}

function makeUserMarketplace(): DeclaredMarketplace {
  return {
    name: "shared-mkt",
    source: { kind: "local", path: "/src/framework" },
    scope: "user",
  };
}

/** The source as the distribution resolved it: where it landed and the version it declares. */
function fakeResolve(localPath: string, version: string | undefined) {
  return { localPath, catalog: version === undefined ? null : { version } };
}

type BuildFor = FrameworkBuilds["buildFor"];

/** Every target's build, with no variant unless one is named. */
function buildsOf(
  buildFor: BuildFor,
  variant?: string,
  overrides?: Record<string, string>
): FrameworkBuilds {
  return {
    variant: async () => variant,
    tiers: ["light", "standard", "smart"],
    overrides: async () => overrides,
    buildFor,
  };
}

const USER_CACHE_ROOT = "/user-cache";
const TMP = "/tmp/given";

/** A fresh private directory per call, as the production wiring makes one. */
function freshStagingDirectory(): () => Promise<string> {
  let count = 0;
  return async () => join(TMP, `aidd-built-${++count}`);
}

function buildEnsurer(
  fs: InMemoryFileAdapter,
  resolved: ReturnType<typeof fakeResolve>,
  builds: FrameworkBuilds,
  version: string = "5.0.0"
): {
  execute(command: EnsureBuiltMarketplaceRequest): Promise<EnsureBuiltMarketplaceResult>;
} {
  const cache = new CacheBuiltMarketplace({
    fs,
    builds,
    version,
    userCacheRoot: () => USER_CACHE_ROOT,
    createStagingDirectory: freshStagingDirectory(),
  });
  return { execute: (command) => cache.execute(command, resolved) };
}

describe("caching a built marketplace", () => {
  let fs: InMemoryFileAdapter;
  let builds: number;
  let buildFor: BuildFor;

  beforeEach(() => {
    fs = new InMemoryFileAdapter();
    builds = 0;
    buildFor = ({ outDir }) =>
      ({
        execute: async () => {
          builds += 1;
          await fs.writeFile(join(outDir, "plugins/aidd-vcs/SKILL.md"), "built content");
          return { outDir, plugins: [], totalFiles: 1 };
        },
      }) satisfies FrameworkBuild;
  });

  it("rebuilds and writes a sentinel when none exists", async () => {
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.rebuilt).toBe(true);
    expect(builds).toBe(1);
    expect(fs.getFile(join(r.builtDir, ".build-version"))).toBe("5.0.0:1.0.0");
  });

  it("rebuilds into an empty tree, so a file the new release dropped does not survive", async () => {
    const uc = buildEnsurer(
      fs,
      fakeResolve("/src/framework", "2.0.0"),
      buildsOf(buildFor),
      "5.0.0"
    );
    const builtDir = resolve(builtMarketplaceDir(PROJECT, "aidd-framework", TOOL.codex));
    await fs.writeFile(join(builtDir, ".build-version"), "5.0.0:1.0.0");
    await fs.writeFile(join(builtDir, "plugins/aidd-refine/05-improve/SKILL.md"), "dropped");

    await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });

    expect(fs.has(join(builtDir, "plugins/aidd-refine/05-improve/SKILL.md"))).toBe(false);
    expect(fs.has(join(builtDir, "plugins/aidd-vcs/SKILL.md"))).toBe(true);
  });

  it("builds a target's agents with the provider chosen for it, and records it in the sentinel", async () => {
    const variants: (string | undefined)[] = [];
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), {
      variant: async (target) => (target === TOOL.codex ? "openai" : undefined),
      tiers: ["light", "standard", "smart"],
      overrides: async () => undefined,
      buildFor: (request) => {
        variants.push(request.variant);
        return buildFor(request);
      },
    });
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(variants).toStrictEqual(["openai"]);
    expect(fs.getFile(join(r.builtDir, ".build-version"))).toBe("5.0.0:1.0.0:openai");
  });

  it("keys the cache on the tier overrides, in tier order, and builds with them", async () => {
    const seen: (Record<string, string> | undefined)[] = [];
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), {
      ...buildsOf(buildFor, "openai", { smart: "b", light: "a" }),
      buildFor: (request) => {
        seen.push(request.overrides);
        return buildFor(request);
      },
    });
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(seen).toStrictEqual([{ smart: "b", light: "a" }]);
    expect(fs.getFile(join(r.builtDir, ".build-version"))).toBe(
      "5.0.0:1.0.0:openai+light=a,smart=b"
    );
  });

  it("rebuilds a published source once its tier overrides changed", async () => {
    const builtDir = resolve(builtMarketplaceDir(PROJECT, "aidd-framework", TOOL.codex));
    fs.setFile(join(builtDir, ".build-version"), "5.0.0:1.0.0:openai");
    const uc = buildEnsurer(
      fs,
      fakeResolve("/src/framework", "1.0.0"),
      buildsOf(buildFor, "openai", { light: "a" })
    );
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.rebuilt).toBe(true);
  });

  it("rebuilds a published source once its agents' provider changed", async () => {
    const builtDir = resolve(builtMarketplaceDir(PROJECT, "aidd-framework", TOOL.codex));
    fs.setFile(join(builtDir, ".build-version"), "5.0.0:1.0.0");
    const uc = buildEnsurer(
      fs,
      fakeResolve("/src/framework", "1.0.0"),
      buildsOf(buildFor, "openai")
    );
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.rebuilt).toBe(true);
    expect(builds).toBe(1);
  });

  it("always rebuilds an unversioned published source, even one its agents' provider marks", async () => {
    const builtDir = resolve(builtMarketplaceDir(PROJECT, "aidd-framework", TOOL.codex));
    fs.setFile(join(builtDir, ".build-version"), "5.0.0:unversioned:openai");
    const uc = buildEnsurer(
      fs,
      fakeResolve("/src/framework", undefined),
      buildsOf(buildFor, "openai")
    );
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.rebuilt).toBe(true);
    expect(r.version).toBe("unversioned");
  });

  it("does not rebuild a published source when the sentinel matches (cliVer:catalogVer)", async () => {
    // A drive-less PROJECT would seed a key the in-memory fs never looks up.
    const builtDir = resolve(builtMarketplaceDir(PROJECT, "aidd-framework", "codex"));
    fs.setFile(join(builtDir, ".build-version"), "5.0.0:1.0.0");
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.rebuilt).toBe(false);
    expect(builds).toBe(0);
  });

  // A directory can change without its version moving.
  it("rebuilds a local source even when the sentinel matches", async () => {
    const builtDir = builtMarketplaceDir(PROJECT, "aidd-framework", "codex");
    fs.setFile(join(builtDir, ".build-version"), "5.0.0:1.0.0");
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.rebuilt).toBe(true);
    expect(builds).toBe(1);
  });

  // An explicit refresh asks for the source to be re-read.
  it("rebuilds a published source when a refresh was asked for", async () => {
    const builtDir = builtMarketplaceDir(PROJECT, "aidd-framework", "codex");
    fs.setFile(join(builtDir, ".build-version"), "5.0.0:1.0.0");
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
      forceRefresh: true,
    });
    expect(r.rebuilt).toBe(true);
  });

  it("builds via a temp dir and copies into the cache when the cache nests under the source (dogfood)", async () => {
    // Source == project root: builtDir nests under source, so guardPaths would throw.
    const uc = buildEnsurer(fs, fakeResolve(PROJECT, "1.0.0"), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.builtDir).toBe(resolve(builtMarketplaceDir(PROJECT, "aidd-framework", "codex")));
    expect(fs.getFile(join(r.builtDir, "plugins/aidd-vcs/SKILL.md"))).toBe("built content");
    expect(fs.listUnder(TMP)).toEqual([]);
  });

  it("stages each dogfood build in its own fresh directory, never a fixed name", async () => {
    const staged: string[] = [];
    const capturing: BuildFor = ({ outDir }) => {
      staged.push(outDir);
      return buildFor({ target: TOOL.codex, mode: "marketplace", outDir });
    };
    const uc = buildEnsurer(fs, fakeResolve(PROJECT, "1.0.0"), buildsOf(capturing));
    for (const target of [TOOL.codex, TOOL.cursor]) {
      await uc.execute({
        projectRoot: PROJECT,
        marketplace: makeMarketplace(),
        target,
        mode: "marketplace",
      });
    }
    expect(staged).toEqual([join(TMP, "aidd-built-1"), join(TMP, "aidd-built-2")]);
  });

  it("memoizes within a run: a second call for the same target/version does not rebuild", async () => {
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), buildsOf(buildFor));
    const opts = {
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace" as const,
    };
    await uc.execute(opts);
    await uc.execute(opts);
    expect(builds).toBe(1);
  });

  it("memoizes per target: a second target of the same marketplace builds again", async () => {
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), buildsOf(buildFor));
    const codex = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    const cursor = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.cursor,
      mode: "marketplace",
    });
    expect(builds).toBe(2);
    expect(codex.builtDir).not.toBe(cursor.builtDir);
  });

  it("reports the catalog version it built", async () => {
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", "1.0.0"), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.version).toBe("1.0.0");
  });

  it("reports a catalog without a version as unversioned", async () => {
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", undefined), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    expect(r.version).toBe("unversioned");
  });

  it("refuses a target and mode pair no build exists for", async () => {
    const uc = buildEnsurer(
      fs,
      fakeResolve("/src/framework", "1.0.0"),
      buildsOf(() => undefined)
    );
    await expect(
      uc.execute({
        projectRoot: PROJECT,
        marketplace: makeMarketplace(),
        target: TOOL.codex,
        mode: "marketplace",
      })
    ).rejects.toThrow("No framework build for target 'codex' mode 'marketplace'.");
  });
});

describe("CacheBuiltMarketplace when a published source's sentinel can be believed", () => {
  let fs: InMemoryFileAdapter;
  let builds: number;
  let buildFor: BuildFor;
  const builtDir = resolve(builtMarketplaceDir(PROJECT, "aidd-framework", "codex"));

  beforeEach(() => {
    fs = new InMemoryFileAdapter();
    builds = 0;
    buildFor = ({ outDir }) =>
      ({
        execute: async () => {
          builds += 1;
          await fs.writeFile(join(outDir, "plugins/aidd-vcs/SKILL.md"), "built content");
          return { outDir, plugins: [], totalFiles: 1 };
        },
      }) satisfies FrameworkBuild;
  });

  async function ensure(catalogVersion: string | undefined): Promise<boolean> {
    const uc = buildEnsurer(fs, fakeResolve("/src/framework", catalogVersion), buildsOf(buildFor));
    const r = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeRemoteMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });
    return r.rebuilt;
  }

  it("rebuilds when no sentinel was ever written", async () => {
    expect(await ensure("1.0.0")).toBe(true);
    expect(builds).toBe(1);
  });

  it("rebuilds when the sentinel names another CLI version", async () => {
    fs.setFile(join(builtDir, ".build-version"), "4.0.0:1.0.0");
    expect(await ensure("1.0.0")).toBe(true);
    expect(builds).toBe(1);
  });

  it("rebuilds a catalog without a version even when the sentinel says unversioned too", async () => {
    fs.setFile(join(builtDir, ".build-version"), "5.0.0:unversioned");
    expect(await ensure(undefined)).toBe(true);
    expect(builds).toBe(1);
  });
});

// The collision bypass stays aimed at an aidd-owned directory, on both paths.
describe("outDir invariant for the cache-rebuild build path", () => {
  it("only ever builds into the aidd build cache or the OS temp dir, never a user directory", async () => {
    const memFs = new InMemoryFileAdapter();
    const capturedOutDirs: string[] = [];
    const capturingBuildFor: BuildFor = ({ outDir }) => {
      capturedOutDirs.push(outDir);
      return {
        execute: async () => {
          await memFs.writeFile(join(outDir, "plugins/aidd-vcs/SKILL.md"), "built content");
          return { outDir, plugins: [], totalFiles: 1 };
        },
      } satisfies FrameworkBuild;
    };

    // Direct path: source lives outside the cache tree → build() writes straight to builtDir.
    const direct = buildEnsurer(
      memFs,
      fakeResolve("/src/framework", "1.0.0"),
      buildsOf(capturingBuildFor)
    );
    await direct.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.codex,
      mode: "marketplace",
    });

    // Dogfood: the source is the project root, so buildViaTemp() routes through a temp dir.
    const dogfood = buildEnsurer(memFs, fakeResolve(PROJECT, "1.0.0"), buildsOf(capturingBuildFor));
    await dogfood.execute({
      projectRoot: PROJECT,
      marketplace: makeMarketplace(),
      target: TOOL.cursor,
      mode: "marketplace",
    });

    expect(capturedOutDirs).toHaveLength(2);
    // The direct-path outDir is resolved (drive letter on win32), so the cache root is too.
    const cacheRoot = resolve(join(PROJECT, BUILT_CACHE_SUBDIR));
    const isTemp = (outDir: string) => outDir.startsWith(`${join(TMP)}${sep}`);
    for (const outDir of capturedOutDirs) {
      const underCache = outDir === cacheRoot || outDir.startsWith(`${cacheRoot}${sep}`);
      expect(underCache || isTemp(outDir)).toBe(true);
    }
    // The dogfood call specifically must have gone through the temp dir, not the cache.
    expect(isTemp(capturedOutDirs[1] ?? "")).toBe(true);
  });

  // A user-scope marketplace serves every project: building it inside one would dangle.
  it("builds a user-scope marketplace outside the project", async () => {
    const memFs = new InMemoryFileAdapter();
    const built: string[] = [];
    const capturing: BuildFor = ({ outDir }) =>
      ({
        execute: async () => {
          built.push(outDir);
          await memFs.writeFile(join(outDir, ".claude-plugin/marketplace.json"), "{}");
          return { outDir, plugins: [], totalFiles: 1 };
        },
      }) satisfies FrameworkBuild;

    const uc = buildEnsurer(memFs, fakeResolve("/src/framework", "1.0.0"), buildsOf(capturing));
    const result = await uc.execute({
      projectRoot: PROJECT,
      marketplace: makeUserMarketplace(),
      target: TOOL.claude,
      mode: "marketplace",
    });

    // result.builtDir comes back resolved (drive letter on win32): so must the prefix.
    expect(result.builtDir.startsWith(resolve(USER_CACHE_ROOT))).toBe(true);
    expect(result.builtDir.startsWith(PROJECT)).toBe(false);
    expect(result.builtDir).toContain(`${sep}5.0.0${sep}`);
  });

  // One source per CLI version: two versions land in disjoint trees, so a purge is safe.
  it("builds two different CLI versions of a user-scope marketplace into disjoint directories", async () => {
    const memFs = new InMemoryFileAdapter();
    const capturing: BuildFor = ({ outDir }) =>
      ({
        execute: async () => {
          await memFs.writeFile(join(outDir, ".claude-plugin/marketplace.json"), "{}");
          return { outDir, plugins: [], totalFiles: 1 };
        },
      }) satisfies FrameworkBuild;

    const buildAt = async (version: string) => {
      const uc = buildEnsurer(
        memFs,
        fakeResolve("/src/framework", "1.0.0"),
        buildsOf(capturing),
        version
      );
      return uc.execute({
        projectRoot: PROJECT,
        marketplace: makeUserMarketplace(),
        target: TOOL.claude,
        mode: "marketplace",
      });
    };

    const v1 = await buildAt("1.0.0");
    const v2 = await buildAt("2.0.0");

    expect(v1.builtDir).not.toBe(v2.builtDir);
    expect(v2.builtDir.startsWith(v1.builtDir)).toBe(false);
    expect(v1.builtDir.startsWith(v2.builtDir)).toBe(false);
  });
});
