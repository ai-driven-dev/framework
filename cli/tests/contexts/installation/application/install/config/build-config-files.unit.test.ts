import { describe, expect, it } from "vitest";
import { buildConfigFiles } from "../../../../../../src/contexts/installation/application/install/config/build-config-files.js";
import { TrackedConfigFiles } from "../../../../../../src/contexts/installation/application/install/config/tracked-config-files.use-case.js";
import { Manifest } from "../../../../../../src/contexts/installation/domain/manifest.js";
import {
  buildInstallationDeps,
  initProject,
} from "../../../../../shared/testing/installation-deps.builder.js";
import { mergingFiles } from "../../../../../shared/testing/merging-files.builder.js";
import { registeredTools, TOOL } from "../../../../../shared/testing/registered-tools.builder.js";
import { StubAssetProvider } from "../../../../../shared/testing/stub-asset-provider.fake.js";

const PROJECT_ROOT = "/test-project";
const RUNTIME = ".opencode/hooks/opencode-events.js";

async function setup(assetContent: string) {
  const deps = await buildInstallationDeps({ tools: registeredTools() });
  await initProject(deps, PROJECT_ROOT);
  const assets = new StubAssetProvider(
    { "opencode/opencode-events.js": assetContent },
    deps.assetProvider
  );
  const trackedConfigFiles = new TrackedConfigFiles(mergingFiles(deps.fs), deps.logger);
  return {
    deps,
    manifest: Manifest.create(),
    configDeps: { trackedConfigFiles, fs: deps.fs, assets },
  };
}

describe("building a tool's config files", () => {
  it("returns the tool's config asset at its output path with its content hashed", async () => {
    const content = "// runtime\n";
    const { manifest, configDeps } = await setup(content);

    const files = await buildConfigFiles(configDeps, registeredTools(), {
      toolId: TOOL.opencode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    expect(
      files.filter((f) => f.relativePath === RUNTIME).map((f) => [f.relativePath, f.content])
    ).toEqual([[RUNTIME, content]]);
  });

  it("leaves out a config file the user owns", async () => {
    const { deps, manifest, configDeps } = await setup("{}");
    await deps.fs.writeFile(`${PROJECT_ROOT}/${RUNTIME}`, "// mine");

    const files = await buildConfigFiles(configDeps, registeredTools(), {
      toolId: TOOL.opencode,
      projectRoot: PROJECT_ROOT,
      manifest,
      force: false,
      version: "1.0.0",
    });

    expect(files.map((f) => f.relativePath)).not.toContain(RUNTIME);
  });
});
