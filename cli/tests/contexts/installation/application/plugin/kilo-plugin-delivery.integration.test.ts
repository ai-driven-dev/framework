import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { builtPlacementOf } from "../../../../../src/composition/orchestration/built-placement.js";
import { InstallTools } from "../../../../../src/contexts/installation/application/install/install-tools.use-case.js";
import { ReplacePluginFiles } from "../../../../../src/contexts/installation/application/materialize/replace-plugin-files.use-case.js";
import { stripJsonComments } from "../../../../../src/shared/domain/reading/jsonc.js";
import {
  buildInstallationDeps,
  initProject,
} from "../../../../shared/testing/installation-deps.builder.js";
import { loadDistributionOf } from "../../../../shared/testing/load-distribution.builder.js";
import { mergingFiles } from "../../../../shared/testing/merging-files.builder.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { REPOSITORY_ROOT } from "../../../../shared/testing/repository-root.builder.js";
import { seedFromDirectory } from "../../../../shared/testing/seed-from-directory.builder.js";
import { buildAddPlugin } from "../../testing/build-add-plugin.builder.js";
import { buildProjectPluginUpdate } from "../../testing/build-update-plugin.builder.js";
import { fakeBuildSources, fakeBuiltDeps } from "../../testing/fake-build-sources.fake.js";

const ROOT = "/test-project";
const FIXTURE = join(REPOSITORY_ROOT, "cli/tests/fixtures/plugins/claude-format/sample-plugin");
const HOOK = ".kilo/hooks/sample-plugin/update_memory.js";
const BRIDGE = ".kilo/plugin/sample-plugin-hooks.js";
const USER_CONFIG = `{
  // Keep this comment and the user's formatting.
  "model": "user/model",
  "permission": { "bash": "ask" },
  "mcp": { "user": { "type": "local", "command": ["node", "user.js"] } }
}\n`;

/** The person's config, comments and keys alike, with only the schema aidd ships merged in. */
async function expectUserConfigKept(
  deps: Awaited<ReturnType<typeof buildInstallationDeps>>,
  configPath: string
): Promise<string> {
  const text = await deps.fs.readFile(join(ROOT, configPath));
  expect(text).toContain("// Keep this comment and the user's formatting.");
  expect(
    JSON.parse(await mergingFiles(deps.fs).readConfigFile(join(ROOT, configPath)))
  ).toStrictEqual({
    ...JSON.parse(stripJsonComments(USER_CONFIG)),
    $schema: "https://app.kilo.ai/config.json",
  });
  return text;
}

async function existingProject(configPath: string) {
  const deps = await buildInstallationDeps({ tools: registeredTools() });
  await initProject(deps, ROOT);
  await deps.fs.writeFile(join(ROOT, configPath), USER_CONFIG);
  const setup = new InstallTools(
    deps.manifestRepo,
    deps.installRuntimeConfigUseCase,
    deps.installIdeConfig
  );
  const setupOptions = {
    projectRoot: ROOT,
    aiTools: [TOOL.kilo],
    ideTools: [],
    force: false,
    version: "test",
    tools: registeredTools(),
  };
  await setup.execute(setupOptions);
  await seedFromDirectory(deps.fs, FIXTURE, { useAbsolutePaths: true });
  const distribution = loadDistributionOf(deps.pluginFetcher, deps.pluginDistributionReader);
  const add = buildAddPlugin(
    { fs: deps.fs, logger: deps.logger },
    { project: deps.manifestRepo, user: deps.userManifestRepo },
    {
      loadDistribution: distribution,
      marketplaceRegistry: deps.marketplaceRegistry,
      ...fakeBuildSources(),
    },
    registeredTools(),
    deps.ensurePluginRuntimeFiles
  );
  const install = () =>
    add.execute({
      githubMarketplace: false,
      source: { kind: "local", path: FIXTURE },
      toolIds: [TOOL.kilo],
      projectRoot: ROOT,
      interactive: false,
    });
  const update = buildProjectPluginUpdate(
    {
      manifestRepo: deps.manifestRepo,
      loadDistribution: distribution,
      replacePluginFiles: new ReplacePluginFiles(
        { fs: deps.fs, ...builtPlacementOf(deps.fs, fakeBuiltDeps()) },
        registeredTools()
      ),
      pluginRuntime: deps.ensurePluginRuntimeFiles,
    },
    registeredTools()
  );
  return { deps, setup, setupOptions, install, update };
}

describe.each(["kilo.jsonc", ".kilo/kilo.jsonc"])(
  "Kilo delivery with a user-owned %s",
  (configPath) => {
    it("keeps the person's config, merging in only the schema, through repeated tool setup", async () => {
      const { deps, setup, setupOptions } = await existingProject(configPath);
      const first = await expectUserConfigKept(deps, configPath);
      expect(deps.manifestRepo.getCurrent()?.hasTool(TOOL.kilo)).toBe(true);
      await setup.execute(setupOptions);
      expect(await deps.fs.readFile(join(ROOT, configPath))).toBe(first);
      const other = configPath === "kilo.jsonc" ? ".kilo/kilo.jsonc" : "kilo.jsonc";
      expect(await deps.fs.fileExists(join(ROOT, other))).toBe(false);
    });

    it("installs the hook and its generated bridge without changing user configuration", async () => {
      const { deps, install } = await existingProject(configPath);
      await install();
      await expectUserConfigKept(deps, configPath);
      expect(await deps.fs.readFile(join(ROOT, HOOK))).toBe(
        await deps.fs.readFile(join(FIXTURE, "hooks/update_memory.js"))
      );
      expect(await deps.fs.readFile(join(ROOT, BRIDGE))).toContain('id: "sample-plugin-hooks"');
      expect(deps.manifestRepo.getCurrent()?.getPlugins(TOOL.kilo)[0]?.version).toBe("1.0.0");
    });

    it("updates the hook and bridge while retaining the exact user configuration", async () => {
      const { deps, install, update } = await existingProject(configPath);
      await install();
      const upgradedHook = 'console.log("upgraded memory hook");\n';
      await deps.fs.writeFile(join(FIXTURE, "hooks/update_memory.js"), upgradedHook);
      await deps.fs.writeFile(
        join(FIXTURE, ".claude-plugin/plugin.json"),
        '{"name":"sample-plugin","version":"2.0.0"}'
      );
      await deps.fs.deleteFile(join(ROOT, BRIDGE));
      expect(
        await update.execute({
          toolIds: [TOOL.kilo],
          projectRoot: ROOT,
        })
      ).toEqual({ updated: ["sample-plugin"], skippedUserScope: [] });
      await expectUserConfigKept(deps, configPath);
      expect(await deps.fs.readFile(join(ROOT, HOOK))).toBe(upgradedHook);
      expect(await deps.fs.readFile(join(ROOT, BRIDGE))).toContain('id: "sample-plugin-hooks"');
      expect(deps.manifestRepo.getCurrent()?.getPlugins(TOOL.kilo)[0]?.version).toBe("2.0.0");
    });
  }
);
