import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildInstallationDeps,
  initAndInstall,
  initProject,
  installTool,
} from "../../../../shared/testing/installation-deps.builder.js";
import { registeredTools, TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { saying } from "../../../../shared/testing/saying.builder.js";
import { KeepPrompter } from "../../../../shared/testing/scripted-prompter.fake.js";

import {
  installPlugin,
  makeRestoreUseCase,
  PROJECT_ROOT,
  RecordingPrompter,
} from "../../testing/restore-scenario.builder.js";

describe("restoring a project on disk", () => {
  it("aborts if project is not initialized", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    const useCase = makeRestoreUseCase(deps);

    await expect(
      useCase.execute({
        version: "test",
        projectRoot: PROJECT_ROOT,
      })
    ).rejects.toThrow(saying("aidd setup"));
  });

  it("reports nothing to restore when files are unmodified", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.claude);

    const result = await makeRestoreUseCase(deps).execute({
      version: "test",
      projectRoot: PROJECT_ROOT,
    });

    expect(result.tools.every((t) => t.nothingToRestore)).toBe(true);
  });

  it("keeps file when prompter returns keep", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.opencode);

    const runtimePath = join(PROJECT_ROOT, ".opencode/hooks/opencode-events.js");
    await deps.fs.writeFile(runtimePath, "// changed");

    const result = await makeRestoreUseCase(deps, new KeepPrompter()).execute({
      version: "test",
      projectRoot: PROJECT_ROOT,
      interactive: true,
    });

    expect(deps.fs.getFile(runtimePath)).toBe("// changed");
    expect(result.tools.find((t) => t.toolId === TOOL.opencode)?.kept).toContain(
      ".opencode/hooks/opencode-events.js"
    );
  });

  it("toolIds filter also scopes plugin restore - does not leak to other AI tools", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    await installTool(deps, PROJECT_ROOT, TOOL.claude);
    await installTool(deps, PROJECT_ROOT, TOOL.codex);
    await installPlugin(deps, TOOL.claude);
    await installPlugin(deps, TOOL.codex);

    const claudePluginFile = join(PROJECT_ROOT, ".claude/plugins/sample-plugin/commands/greet.md");
    const codexPluginFile = join(
      PROJECT_ROOT,
      ".codex/plugins/sample-plugin/skills/hello/SKILL.md"
    );
    await deps.fs.writeFile(claudePluginFile, "CORRUPTED CLAUDE");
    await deps.fs.writeFile(codexPluginFile, "CORRUPTED CODEX");

    await makeRestoreUseCase(deps).execute({
      version: "test",
      projectRoot: PROJECT_ROOT,
      toolIds: [TOOL.claude],
      force: true,
    });

    expect(deps.fs.getFile(claudePluginFile)).not.toBe("CORRUPTED CLAUDE");
    expect(deps.fs.getFile(codexPluginFile)).toBe("CORRUPTED CODEX");
  });

  it("ide restore never touches AI plugin files, scoped or unscoped", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    await installTool(deps, PROJECT_ROOT, TOOL.vscode);
    await installTool(deps, PROJECT_ROOT, TOOL.claude);
    await installPlugin(deps, TOOL.claude);

    const claudePluginFile = join(PROJECT_ROOT, ".claude/plugins/sample-plugin/commands/greet.md");
    await deps.fs.writeFile(claudePluginFile, "CORRUPTED CLAUDE");

    await makeRestoreUseCase(deps).execute({
      version: "test",
      projectRoot: PROJECT_ROOT,
      toolIds: [TOOL.vscode],
      force: true,
    });

    expect(deps.fs.getFile(claudePluginFile)).toBe("CORRUPTED CLAUDE");
  });

  it("unscoped restore still restores every installed AI tool's plugins (no regression)", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initProject(deps, PROJECT_ROOT);
    await installTool(deps, PROJECT_ROOT, TOOL.claude);
    await installTool(deps, PROJECT_ROOT, TOOL.codex);
    await installPlugin(deps, TOOL.claude);
    await installPlugin(deps, TOOL.codex);

    const claudePluginFile = join(PROJECT_ROOT, ".claude/plugins/sample-plugin/commands/greet.md");
    const codexPluginFile = join(
      PROJECT_ROOT,
      ".codex/plugins/sample-plugin/skills/hello/SKILL.md"
    );
    await deps.fs.writeFile(claudePluginFile, "CORRUPTED CLAUDE");
    await deps.fs.writeFile(codexPluginFile, "CORRUPTED CODEX");

    await makeRestoreUseCase(deps).execute({
      version: "test",
      projectRoot: PROJECT_ROOT,
      force: true,
    });

    expect(deps.fs.getFile(claudePluginFile)).not.toBe("CORRUPTED CLAUDE");
    expect(deps.fs.getFile(codexPluginFile)).not.toBe("CORRUPTED CODEX");
  });

  it("does not remove untracked files in tool directory", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.claude);

    const untrackedPath = join(PROJECT_ROOT, ".claude/rules/user-added-rule.md");
    await deps.fs.writeFile(untrackedPath, "user added content");

    await makeRestoreUseCase(deps).execute({
      version: "test",
      projectRoot: PROJECT_ROOT,
      force: true,
    });

    expect(deps.fs.has(untrackedPath)).toBe(true);
  });

  it("aborts in non-interactive mode when modified files exist and --force is not set", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.opencode);

    const runtimePath = join(PROJECT_ROOT, ".opencode/hooks/opencode-events.js");
    await deps.fs.writeFile(runtimePath, "// changed");

    await expect(
      makeRestoreUseCase(deps).execute({
        version: "test",
        projectRoot: PROJECT_ROOT,
        interactive: false,
        force: false,
      })
    ).rejects.toThrow(saying("--force"));
  });

  it("passes reason 'modified' to prompter when file is changed on disk", async () => {
    const deps = await buildInstallationDeps({ tools: registeredTools() });
    await initAndInstall(deps, PROJECT_ROOT, TOOL.opencode);

    const runtimePath = join(PROJECT_ROOT, ".opencode/hooks/opencode-events.js");
    await deps.fs.writeFile(runtimePath, "// changed");

    const prompter = new RecordingPrompter("overwrite");
    await makeRestoreUseCase(deps, prompter).execute({
      version: "test",
      projectRoot: PROJECT_ROOT,
      interactive: true,
    });

    const call = prompter.calls.find(
      (c) => c.relativePath === ".opencode/hooks/opencode-events.js"
    );
    expect(call).toBeDefined();
    expect(call?.reason).toBe("modified");
  });
});
