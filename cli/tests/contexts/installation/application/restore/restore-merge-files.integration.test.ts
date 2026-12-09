import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildInstallationDeps,
  FIXTURE_DIR,
  initProject,
  installTool,
} from "../../../../shared/testing/installation-deps.builder.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { KeepPrompter } from "../../../../shared/testing/scripted-prompter.fake.js";

import { makeRestoreUseCase, PROJECT_ROOT } from "../../testing/restore-scenario.builder.js";

describe("restoring merge files on disk", () => {
  describe("merge file restore", () => {
    it("reports nothing to restore when merge file keys are unmodified", async () => {
      const deps = await buildInstallationDeps({ tools: registeredTools() });
      await initProject(deps, PROJECT_ROOT);
      await installTool(deps, PROJECT_ROOT, TOOL.vscode);

      const result = await makeRestoreUseCase(deps).execute({
        frameworkPath: FIXTURE_DIR,
        version: "test",
        projectRoot: PROJECT_ROOT,
      });

      const vscodeTool = result.tools.find((t) => t.toolId === "vscode");
      expect(vscodeTool?.nothingToRestore).toBe(true);
    });

    it("restores merge file when a tracked key has drifted", async () => {
      const deps = await buildInstallationDeps({ tools: registeredTools() });
      await initProject(deps, PROJECT_ROOT);
      await installTool(deps, PROJECT_ROOT, TOOL.vscode);

      const settingsPath = join(PROJECT_ROOT, ".vscode/settings.json");
      await deps.fs.writeFile(
        settingsPath,
        JSON.stringify({ "editor.formatOnSave": false }, null, 2)
      );

      const result = await makeRestoreUseCase(deps).execute({
        frameworkPath: FIXTURE_DIR,
        version: "test",
        projectRoot: PROJECT_ROOT,
        force: true,
      });

      const vscodeTool = result.tools.find((t) => t.toolId === "vscode");
      expect(vscodeTool?.restored).toContain(".vscode/settings.json");
    });

    it("recreates deleted merge file", async () => {
      const deps = await buildInstallationDeps({ tools: registeredTools() });
      await initProject(deps, PROJECT_ROOT);
      await installTool(deps, PROJECT_ROOT, TOOL.vscode);

      const settingsPath = join(PROJECT_ROOT, ".vscode/settings.json");
      await deps.fs.deleteFile(settingsPath);

      const result = await makeRestoreUseCase(deps).execute({
        frameworkPath: FIXTURE_DIR,
        version: "test",
        projectRoot: PROJECT_ROOT,
        force: true,
      });

      const vscodeTool = result.tools.find((t) => t.toolId === "vscode");
      expect(vscodeTool?.restored).toContain(".vscode/settings.json");
      expect(deps.fs.has(settingsPath)).toBe(true);
    });

    it.each([
      ["asked", true],
      ["unattended, without --force", false],
    ])(
      "restores a merged file that keeps the person's values without a question, %s",
      async (_, interactive) => {
        const deps = await buildInstallationDeps({ tools: registeredTools() });
        await initProject(deps, PROJECT_ROOT);
        await installTool(deps, PROJECT_ROOT, TOOL.vscode);

        const settingsPath = join(PROJECT_ROOT, ".vscode/settings.json");
        await deps.fs.writeFile(
          settingsPath,
          JSON.stringify({ "editor.formatOnSave": false }, null, 2)
        );

        const result = await makeRestoreUseCase(deps, new KeepPrompter()).execute({
          frameworkPath: FIXTURE_DIR,
          version: "test",
          projectRoot: PROJECT_ROOT,
          force: false,
          interactive,
        });

        const vscodeTool = result.tools.find((t) => t.toolId === "vscode");
        expect(vscodeTool?.kept).not.toContain(".vscode/settings.json");
        const content = JSON.parse(deps.fs.getFile(settingsPath) ?? "{}");
        expect(content).toMatchObject({ "editor.formatOnSave": false });
      }
    );

    it("file filter skips merge files not matching the filter", async () => {
      const deps = await buildInstallationDeps({ tools: registeredTools() });
      await initProject(deps, PROJECT_ROOT);
      await installTool(deps, PROJECT_ROOT, TOOL.vscode);

      const settingsPath = join(PROJECT_ROOT, ".vscode/settings.json");
      await deps.fs.writeFile(
        settingsPath,
        JSON.stringify({ "editor.formatOnSave": false }, null, 2)
      );

      const result = await makeRestoreUseCase(deps).execute({
        frameworkPath: FIXTURE_DIR,
        version: "test",
        projectRoot: PROJECT_ROOT,
        force: true,
        files: ["CLAUDE.md"],
      });

      const vscodeTool = result.tools.find((t) => t.toolId === "vscode");
      expect(vscodeTool?.nothingToRestore).toBe(true);
    });
  });
});
