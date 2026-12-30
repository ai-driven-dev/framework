import { loadDistributionOf } from "../../../../shared/testing/load-distribution.builder.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
/** Never .opencode/plugin/: OpenCode imports it in-process, where a hook script kills the host. */

import { join, posix } from "node:path";
import { describe, expect, it } from "vitest";
import { CapturingLogger } from "../../../../shared/testing/capturing-logger.fake.js";
import {
  buildInstallationDeps,
  initAndInstall,
} from "../../../../shared/testing/installation-deps.builder.js";
import { seedFromDirectory } from "../../../../shared/testing/seed-from-directory.builder.js";
import { buildAddPlugin } from "../../testing/build-add-plugin.builder.js";
import { fakeBuildSources } from "../../testing/fake-build-sources.fake.js";
import { FakeMarketplaceRegistry } from "../../testing/fake-marketplace-registry.fake.js";

const PLUGIN_FIXTURE = join(process.cwd(), "tests/fixtures/plugins/claude-format/sample-plugin");
const PROJECT_ROOT = "/test-project";

async function installSamplePlugin() {
  const deps = await buildInstallationDeps({ tools: registeredTools() });
  await initAndInstall(deps, PROJECT_ROOT, TOOL.opencode);
  await seedFromDirectory(deps.fs, PLUGIN_FIXTURE, { useAbsolutePaths: true });
  const capturingLogger = new CapturingLogger();
  const registry = new FakeMarketplaceRegistry();
  const useCase = buildAddPlugin(
    { fs: deps.fs, logger: capturingLogger },
    { project: deps.manifestRepo, user: deps.userManifestRepo },
    {
      loadDistribution: loadDistributionOf(deps.pluginFetcher, deps.pluginDistributionReader),
      marketplaceRegistry: registry,
      ...fakeBuildSources(),
    },
    registeredTools()
  );
  await useCase.execute({
    githubMarketplace: false,
    source: { kind: "local", path: PLUGIN_FIXTURE },
    toolIds: [TOOL.opencode],
    projectRoot: PROJECT_ROOT,
    interactive: false,
  });
  return { deps, capturingLogger };
}

describe("AddPlugin OpenCode hooks install (Phase 7)", () => {
  it("writes every hooks/ script but the manifest under .opencode/hooks/<plugin>/", async () => {
    const { deps } = await installSamplePlugin();

    // deps.fs lists "/"-normalised keys: a native `join` would answer "\\" on win32.
    const writtenPaths = deps.fs.listUnder(PROJECT_ROOT);
    expect(writtenPaths).toContain(
      posix.join(PROJECT_ROOT, ".opencode", "hooks", "sample-plugin", "update_memory.js")
    );
    expect(writtenPaths).not.toContain(
      posix.join(PROJECT_ROOT, ".opencode", "hooks", "sample-plugin", "hooks.json")
    );
    expect(writtenPaths).not.toContain(
      posix.join(PROJECT_ROOT, ".opencode", "plugin", "update_memory.js")
    );
  });

  it("emits no logger.warn - hooks are delivered, not skipped", async () => {
    const { capturingLogger } = await installSamplePlugin();

    expect(capturingLogger.warnMessages).toEqual([]);
  });
});

// OpenCode is reached through ContentTranslator, so without flatHooksBridge nothing triggers.
describe("AddPlugin OpenCode event bridge (Lot B)", () => {
  it("generates .opencode/plugin/<plugin>-hooks.js for a plugin's mapped hook", async () => {
    const { deps } = await installSamplePlugin();

    const writtenPaths = deps.fs.listUnder(PROJECT_ROOT);
    expect(writtenPaths).toContain(
      posix.join(PROJECT_ROOT, ".opencode", "plugin", "sample-plugin-hooks.js")
    );
    expect(writtenPaths).toContain(
      posix.join(PROJECT_ROOT, ".opencode", "hooks", "opencode-events.js")
    );
  });
});
