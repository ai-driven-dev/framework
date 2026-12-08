import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogHostNamesOf } from "../../../../../../src/composition/contexts/host-registration.js";
import { removeEnabledPluginOf } from "../../../../../../src/composition/contexts/installation.js";
import { trackedSharedSettings } from "../../../../../../src/contexts/installation/application/sync/tracked-shared-settings.js";
import { RecordedPlugin } from "../../../../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import { FileHash } from "../../../../../../src/shared/domain/file-hash.js";
import { InstallationFile } from "../../../../../../src/shared/domain/installation-file.js";
import { builtMarketplaceDir } from "../../../../../../src/shared/domain/layout/aidd-layout.js";
import { CapturingLogger } from "../../../../../shared/testing/capturing-logger.fake.js";
import { InMemoryFileAdapter } from "../../../../../shared/testing/in-memory-file-adapter.fake.js";
import { registeredTools, TOOL } from "../../../../../shared/testing/registered-tools.builder.js";
import { aManifest } from "../../../testing/manifest.builder.js";

const ROOT = "/project";
const PATH = ".claude/settings.json";
const ABSOLUTE = resolve(ROOT, PATH);
const tool = registeredTools().aiProfile(TOOL.claude);

function removalOver(fs: InMemoryFileAdapter, logger: CapturingLogger) {
  return removeEnabledPluginOf(
    trackedSharedSettings({ fs, logger }),
    catalogHostNamesOf(fs, registeredTools())
  );
}

function plugin(marketplace?: string): RecordedPlugin {
  return RecordedPlugin.fromMetadata({
    name: "aidd-dev",
    version: "1.0.0",
    source: { kind: "local", path: "/fixture" },
    strict: false,
    scope: "project",
    marketplace,
  });
}

describe("removing the entry that enabled a plugin", () => {
  it("drops the entry on the name the host gave the marketplace, not the alias it is registered under", async () => {
    const copilotPath = ".github/copilot/settings.json";
    const absolute = resolve(ROOT, copilotPath);
    const before = JSON.stringify({
      enabledPlugins: { "aidd-dev@hosted-name": true, "aidd-dev@other": true },
    });
    const fs = new InMemoryFileAdapter({ [absolute]: before }, [ROOT]);
    const manifest = aManifest()
      .withTool(TOOL.copilot, [
        new InstallationFile({
          relativePath: copilotPath,
          content: before,
          hash: FileHash.of(before),
        }),
      ])
      .build();
    const useCase = removalOver(fs, new CapturingLogger());

    await useCase.execute({
      plugin: plugin("alias"),
      tool: registeredTools().aiProfile(TOOL.copilot),
      projectRoot: ROOT,
      manifest,
      hostRef: "aidd-dev@hosted-name",
    });

    expect(JSON.parse(await fs.readFile(absolute))).toEqual({
      enabledPlugins: { "aidd-dev@other": true },
    });
  });

  it("drops the entry on the name the built catalog declares when the host recorded no ref", async () => {
    const catalog = join(
      resolve(builtMarketplaceDir(ROOT, "alias", TOOL.claude)),
      tool.distributionPaths("marketplace")[0] ?? ""
    );
    const before = JSON.stringify({
      enabledPlugins: { "aidd-dev@catalog-name": true, "aidd-dev@other": true },
    });
    const fs = new InMemoryFileAdapter(
      { [ABSOLUTE]: before, [catalog]: JSON.stringify({ name: "catalog-name", plugins: [] }) },
      [ROOT]
    );
    const manifest = aManifest()
      .withTool(TOOL.claude, [
        new InstallationFile({ relativePath: PATH, content: before, hash: FileHash.of(before) }),
      ])
      .build();

    await removalOver(fs, new CapturingLogger()).execute({
      plugin: plugin("alias"),
      tool,
      projectRoot: ROOT,
      manifest,
    });

    expect(JSON.parse(await fs.readFile(ABSOLUTE))).toEqual({
      enabledPlugins: { "aidd-dev@other": true },
    });
  });

  it("neither warns of a rewrite nor writes when the settings file is malformed, since it holds no entry to take out", async () => {
    const malformed = '{"enabledPlugins": {"aidd-dev@local": true},}';
    const fs = new InMemoryFileAdapter({ [ABSOLUTE]: malformed }, [ROOT]);
    const logger = new CapturingLogger();
    const manifest = aManifest().withTool(TOOL.claude, []).build();
    const useCase = removalOver(fs, logger);

    await useCase.execute({ plugin: plugin("local"), tool, projectRoot: ROOT, manifest });

    expect(logger.warnMessages).toEqual([]);
    expect(await fs.readFile(ABSOLUTE)).toBe(malformed);
  });
});
