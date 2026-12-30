import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildInstallationDeps,
  initProject,
  installTool,
} from "../../../../shared/testing/installation-deps.builder.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { OverwritePrompter } from "../../../../shared/testing/scripted-prompter.fake.js";
import { makeRestoreUseCase, PROJECT_ROOT } from "../../testing/restore-scenario.builder.js";

const SETTINGS = ".vscode/settings.json";
const KEYBINDINGS = ".vscode/keybindings.json";

async function installedVscode() {
  const deps = await buildInstallationDeps({ tools: registeredTools() });
  await initProject(deps, PROJECT_ROOT);
  await installTool(deps, PROJECT_ROOT, TOOL.vscode);
  return deps;
}

async function restoreVscode(deps: Awaited<ReturnType<typeof installedVscode>>) {
  const result = await makeRestoreUseCase(deps, new OverwritePrompter()).execute({
    version: "test",
    projectRoot: PROJECT_ROOT,
    force: true,
    interactive: false,
  });
  const vscodeTool = result.tools.find((t) => t.toolId === "vscode");
  if (vscodeTool === undefined) throw new Error("vscode must be restored");
  return vscodeTool;
}

describe("restoring the IDE config setup wrote", () => {
  it.each([SETTINGS, KEYBINDINGS])("recreates the deleted %s", async (relativePath) => {
    const deps = await installedVscode();
    const shipped = deps.fs.getFile(join(PROJECT_ROOT, relativePath));
    await deps.fs.deleteFile(join(PROJECT_ROOT, relativePath));

    const tool = await restoreVscode(deps);

    expect(tool.unrestorable).toEqual([]);
    expect(tool.restored).toContain(relativePath);
    expect(JSON.parse(deps.fs.getFile(join(PROJECT_ROOT, relativePath)) ?? "null")).toEqual(
      JSON.parse(shipped ?? "null")
    );
  });

  it("restores a modified settings file and keeps the keys the person added", async () => {
    const deps = await installedVscode();
    const path = join(PROJECT_ROOT, SETTINGS);
    await deps.fs.writeFile(
      path,
      JSON.stringify({ "extensions.autoUpdate": false, "my.own.key": 1 }, null, 2)
    );

    const tool = await restoreVscode(deps);

    expect(tool.unrestorable).toEqual([]);
    expect(JSON.parse(deps.fs.getFile(path) ?? "{}")).toMatchObject({
      "extensions.autoUpdate": false,
      "my.own.key": 1,
    });
  });
});
