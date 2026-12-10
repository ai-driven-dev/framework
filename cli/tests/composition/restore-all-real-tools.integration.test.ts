import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PluginDistributionReaderAdapter } from "../../src/contexts/distribution/infrastructure/plugin-distribution-reader-adapter.js";
import { ReportStatus } from "../../src/contexts/installation/application/report-status.use-case.js";
import { RestoreGlobal } from "../../src/contexts/installation/application/restore/project/restore-global.use-case.js";
import { DetectPluginDrift } from "../../src/contexts/installation/application/shared/detect-plugin-drift.use-case.js";
import { RestoreAll } from "../../src/orchestration/sync/restore-all.use-case.js";
import { render } from "../../src/presentation/errors/error-translator.presenter.js";
import type { AiToolId } from "../../src/shared/domain/tool.js";
import { buildAddPlugin } from "../contexts/installation/testing/build-add-plugin.builder.js";
import {
  restoreAllPluginsOf,
  restoreOf,
} from "../contexts/installation/testing/build-restore.builder.js";
import {
  fakeBuildSources,
  fakeBuiltDeps,
} from "../contexts/installation/testing/fake-build-sources.fake.js";
import {
  buildInstallationDeps,
  initAndInstall,
  installTool,
} from "../shared/testing/installation-deps.builder.js";
import { loadDistributionOf } from "../shared/testing/load-distribution.builder.js";
import { manifestProbesOf } from "../shared/testing/manifest-probes-of.builder.js";
import { mergingFiles } from "../shared/testing/merging-files.builder.js";
import { registeredTools, TOOL } from "../shared/testing/registered-tools.builder.js";
import { OverwritePrompter, ScriptedPrompter } from "../shared/testing/scripted-prompter.fake.js";
import { seedFromDirectory } from "../shared/testing/seed-from-directory.builder.js";

const PROJECT_ROOT = "/test-project";
const PLUGIN_FIXTURE = join(process.cwd(), "tests/fixtures/plugins/claude-format/sample-plugin");

type Deps = Awaited<ReturnType<typeof buildInstallationDeps>>;

function builtDeps(deps: Deps) {
  return fakeBuiltDeps({
    marketplaceRegistry: deps.marketplaceRegistry,
    homedir: () => "/home/test",
  });
}

async function installPlugin(
  deps: Deps,
  toolId: AiToolId,
  pluginReader: PluginDistributionReaderAdapter
): Promise<void> {
  await buildAddPlugin(
    { fs: deps.fs, logger: deps.logger },
    { project: deps.manifestRepo, user: deps.userManifestRepo },
    {
      loadDistribution: loadDistributionOf(deps.pluginFetcher, pluginReader),
      marketplaceRegistry: deps.marketplaceRegistry,
      ...fakeBuildSources(),
    },
    registeredTools()
  ).execute({
    githubMarketplace: false,
    source: { kind: "local", path: PLUGIN_FIXTURE },
    toolIds: [toolId],
    projectRoot: PROJECT_ROOT,
    interactive: false,
  });
}

function makeRestoreAll(
  deps: Deps,
  pluginReader: PluginDistributionReaderAdapter,
  prompter: OverwritePrompter | ScriptedPrompter = new OverwritePrompter()
): RestoreAll {
  const reportStatus = new ReportStatus(
    {
      fs: mergingFiles(deps.fs),
      manifestRepo: deps.manifestRepo,
      detectPluginDrift: new DetectPluginDrift(deps.fs, registeredTools(), () => "/home/dev"),
    },
    registeredTools()
  );
  const restoreUseCase = restoreOf({
    ...deps,
    fs: mergingFiles(deps.fs),
    prompter,
    plugins: restoreAllPluginsOf({
      ...deps,
      loadDistribution: loadDistributionOf(deps.pluginFetcher, pluginReader),
      builtDeps: builtDeps(deps),
    }),
  });
  return new RestoreAll(
    prompter,
    reportStatus,
    new RestoreGlobal(deps.manifestRepo, restoreUseCase)
  );
}

function countingReader(fs: Deps["fs"]): {
  reader: PluginDistributionReaderAdapter;
  count: () => number;
} {
  const reader = new PluginDistributionReaderAdapter(fs, manifestProbesOf(registeredTools()));
  let calls = 0;
  const original = reader.read.bind(reader);
  reader.read = async (...args: Parameters<typeof original>) => {
    calls++;
    return original(...args);
  };
  return { reader, count: () => calls };
}

describe("RestoreAll - the --force flag", () => {
  /** `--force` folded into `interactive` made a non-TTY run report every file unmodified. */
  async function setupWithModifiedTrackedFile(): Promise<{
    deps: Deps;
    reader: PluginDistributionReaderAdapter;
    trackedPath: string;
  }> {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.opencode);

    const manifest = await deps.manifestRepo.load();
    const tracked = manifest?.getToolFiles(TOOL.opencode) ?? [];
    expect(tracked.length, "the fixture must track at least one file").toBeGreaterThan(0);

    const trackedPath = join(PROJECT_ROOT, tracked[0].relativePath);
    await deps.fs.writeFile(trackedPath, "EDITED OUTSIDE THE CLI");

    return {
      deps,
      reader: new PluginDistributionReaderAdapter(deps.fs, manifestProbesOf(registeredTools())),
      trackedPath,
    };
  }

  it("restores a modified tracked file when force is set", async () => {
    const { deps, reader, trackedPath } = await setupWithModifiedTrackedFile();

    const result = await makeRestoreAll(deps, reader).execute(PROJECT_ROOT, true, false);

    expect(deps.fs.getFile(trackedPath)).not.toBe("EDITED OUTSIDE THE CLI");
    expect(result.errors, "force must reach the decision, not raise InputRequired").toEqual([]);
    expect(result.failed).toBe(false);
    expect(result.totalRestored).toBeGreaterThan(0);
  });

  it("keeps a modified tracked file and reports why when force is not set", async () => {
    const { deps, reader, trackedPath } = await setupWithModifiedTrackedFile();

    const result = await makeRestoreAll(deps, reader).execute(PROJECT_ROOT, false, false);

    expect(deps.fs.getFile(trackedPath)).toBe("EDITED OUTSIDE THE CLI");
    expect(result.totalRestored).toBe(0);
    expect(result.errors.map((e) => render(e.error)).join(" ")).toContain("--force");
    expect(result.failed, "a kept file is an error the run fails on").toBe(true);
  });
});

describe("RestoreAll - an interactive run that ticks nothing", () => {
  it("restores nothing: an empty selection is a decision, not the absence of one", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.opencode);
    const manifest = await deps.manifestRepo.load();
    const tracked = manifest?.getToolFiles(TOOL.opencode) ?? [];
    const trackedPath = join(PROJECT_ROOT, tracked[0].relativePath);
    await deps.fs.writeFile(trackedPath, "EDITED OUTSIDE THE CLI");
    const prompter = new ScriptedPrompter([ScriptedPrompter.answer.checkbox([])]);

    const result = await makeRestoreAll(
      deps,
      new PluginDistributionReaderAdapter(deps.fs, manifestProbesOf(registeredTools())),
      prompter
    ).execute(PROJECT_ROOT, false, true);

    expect(deps.fs.getFile(trackedPath)).toBe("EDITED OUTSIDE THE CLI");
    expect(result).toStrictEqual({
      totalRestored: 0,
      totalKept: 0,
      pluginNamesRestored: [],
      errors: [],
      failed: false,
      unrestorable: [],
      nativeOnlyToolIds: [],
    });
  });
});

describe("RestoreAll - plugin materialization", () => {
  it("restores a corrupted plugin file with exactly one materialization call (translate-mode: claude)", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.claude);
    await seedFromDirectory(deps.fs, PLUGIN_FIXTURE, { useAbsolutePaths: true });
    await installPlugin(
      deps,
      TOOL.claude,
      new PluginDistributionReaderAdapter(deps.fs, manifestProbesOf(registeredTools()))
    );

    const pluginFile = join(PROJECT_ROOT, ".claude/plugins/sample-plugin/commands/greet.md");
    await deps.fs.writeFile(pluginFile, "CORRUPTED CONTENT");

    // Counting reader wired only from here - installPlugin's own read() must not count.
    const { reader, count } = countingReader(deps.fs);
    const useCase = makeRestoreAll(deps, reader);
    await useCase.execute(PROJECT_ROOT, false, false);

    expect(deps.fs.getFile(pluginFile)).not.toBe("CORRUPTED CONTENT");
    expect(deps.fs.getFile(pluginFile)).toContain("Greet from sample-plugin.");
    expect(count()).toBe(1);
  });

  it("leaves a corrupted shared user plugin to explicit user-scope repair (cursor)", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.cursor);
    await seedFromDirectory(deps.fs, PLUGIN_FIXTURE, { useAbsolutePaths: true });
    await installPlugin(
      deps,
      TOOL.cursor,
      new PluginDistributionReaderAdapter(deps.fs, manifestProbesOf(registeredTools()))
    );

    const manifestAfterInstall = deps.userManifestRepo.getCurrent();
    const plugin = manifestAfterInstall
      ?.getPlugins(TOOL.cursor)
      .find((p) => p.name === "sample-plugin");
    const trackedRelativePath = [...(plugin?.files.keys() ?? [])][0];
    if (trackedRelativePath === undefined) throw new Error("the cursor plugin tracked no file");
    const pluginFile = join(homedir(), ".cursor/plugins/local", trackedRelativePath);
    await deps.fs.writeFile(pluginFile, "CORRUPTED CONTENT");

    const { reader, count } = countingReader(deps.fs);
    const useCase = makeRestoreAll(deps, reader);
    await useCase.execute(PROJECT_ROOT, false, false);

    expect(deps.fs.getFile(pluginFile)).toBe("CORRUPTED CONTENT");
    expect(count()).toBe(0);
  });

  it("result.pluginNamesRestored lists the restored plugin exactly once", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.claude);
    await seedFromDirectory(deps.fs, PLUGIN_FIXTURE, { useAbsolutePaths: true });
    const { reader } = countingReader(deps.fs);
    await installPlugin(deps, TOOL.claude, reader);

    const pluginFile = join(PROJECT_ROOT, ".claude/plugins/sample-plugin/commands/greet.md");
    await deps.fs.writeFile(pluginFile, "CORRUPTED CONTENT");

    const result = await makeRestoreAll(deps, reader).execute(PROJECT_ROOT, false, false);

    expect(result.pluginNamesRestored).toEqual(["sample-plugin"]);
    expect(result.errors).toHaveLength(0);
  });

  it("a plugin already up to date is not listed as restored and produces no error", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.claude);
    await seedFromDirectory(deps.fs, PLUGIN_FIXTURE, { useAbsolutePaths: true });
    const { reader } = countingReader(deps.fs);
    await installPlugin(deps, TOOL.claude, reader);

    // Nothing corrupted - plugin files are already at their installed state.
    const manifestBefore = await deps.manifestRepo.load();
    const pluginBefore = manifestBefore
      ?.getPlugins(TOOL.claude)
      .find((p) => p.name === "sample-plugin");

    const result = await makeRestoreAll(deps, reader).execute(PROJECT_ROOT, false, false);

    expect(result.pluginNamesRestored).toEqual([]);
    expect(result.errors).toHaveLength(0);
    const manifestAfter = await deps.manifestRepo.load();
    const pluginAfter = manifestAfter
      ?.getPlugins(TOOL.claude)
      .find((p) => p.name === "sample-plugin");
    expect(pluginAfter?.files).toEqual(pluginBefore?.files);
  });

  it("interactive restore with an explicit file selection also skips unselected plugin files (translate-mode)", async () => {
    // The picker never offers plugin drift, so no plugin path can match `ctx.fileFilter`.
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.claude);
    await installTool(deps, PROJECT_ROOT, TOOL.opencode);
    await seedFromDirectory(deps.fs, PLUGIN_FIXTURE, { useAbsolutePaths: true });
    const { reader } = countingReader(deps.fs);
    await installPlugin(deps, TOOL.claude, reader);

    const pluginFile = join(PROJECT_ROOT, ".claude/plugins/sample-plugin/commands/greet.md");
    await deps.fs.writeFile(pluginFile, "CORRUPTED CONTENT");
    const runtimePath = join(PROJECT_ROOT, ".opencode/hooks/opencode-events.js");
    await deps.fs.writeFile(runtimePath, "CORRUPTED RUNTIME");

    // Whether the runtime file is repaired is not asserted.
    const prompter = new ScriptedPrompter([
      ScriptedPrompter.answer.checkbox([".opencode/hooks/opencode-events.js"]),
    ]);
    const useCase = makeRestoreAll(deps, reader, prompter);
    await useCase.execute(PROJECT_ROOT, false, true);

    expect(deps.fs.getFile(pluginFile)).toBe("CORRUPTED CONTENT");
  });

  it("unscoped restore still restores every installed AI tool's plugins (no regression)", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.claude);
    await installTool(deps, PROJECT_ROOT, TOOL.codex);
    await seedFromDirectory(deps.fs, PLUGIN_FIXTURE, { useAbsolutePaths: true });
    const { reader } = countingReader(deps.fs);
    await installPlugin(deps, TOOL.claude, reader);
    await buildAddPlugin(
      { fs: deps.fs, logger: deps.logger },
      { project: deps.manifestRepo, user: deps.userManifestRepo },
      {
        loadDistribution: loadDistributionOf(deps.pluginFetcher, reader),
        marketplaceRegistry: deps.marketplaceRegistry,
        ...fakeBuildSources(),
      },
      registeredTools()
    ).execute({
      githubMarketplace: false,
      source: { kind: "local", path: PLUGIN_FIXTURE },
      toolIds: [TOOL.codex],
      projectRoot: PROJECT_ROOT,
      interactive: false,
    });

    const claudePluginFile = join(PROJECT_ROOT, ".claude/plugins/sample-plugin/commands/greet.md");
    const codexPluginFile = join(
      PROJECT_ROOT,
      ".codex/plugins/sample-plugin/skills/hello/SKILL.md"
    );
    await deps.fs.writeFile(claudePluginFile, "CORRUPTED CLAUDE");
    await deps.fs.writeFile(codexPluginFile, "CORRUPTED CODEX");

    await makeRestoreAll(deps, reader).execute(PROJECT_ROOT, false, false);

    expect(deps.fs.getFile(claudePluginFile)).not.toBe("CORRUPTED CLAUDE");
    expect(deps.fs.getFile(codexPluginFile)).not.toBe("CORRUPTED CODEX");
  });
});
