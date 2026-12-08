import { describe, expect, it } from "vitest";
import { jsoncMainSessionSettings } from "../../src/contexts/installation/infrastructure/jsonc-main-session-settings.js";
import { mergesIntoFile } from "../../src/shared/domain/merge.js";
import { posixRelative } from "../../src/shared/domain/paths.model.js";
import {
  buildInstallationDeps,
  initAndInstall,
} from "../shared/testing/installation-deps.builder.js";
import { registeredTools } from "../shared/testing/registered-tools.builder.js";

const PROJECT_ROOT = "/project";
const TOOLS = registeredTools();

/** Where each file a tool writes is declared: aidd's own, or one the person and the host edit too. */
function declaredOwnership(toolId: string) {
  const profile = TOOLS.profile(toolId);
  const assets = profile.configAssets();
  const merged = profile.configWrites().map((write) => write.capability.fileOf("{}"));
  const writtenWhole = profile.kind === "ai" ? Object.values(profile.configFiles()) : [];
  return {
    shared: assets
      .filter((asset) => asset.delivery === "section")
      .map((asset) => asset.destination),
    aidds: assets.filter((asset) => asset.delivery !== "section").map((asset) => asset.destination),
    merged,
    writtenWhole,
    sections: profile.settingsFiles(),
  };
}

describe.each(TOOLS.idsInCanonicalOrder())("%s's config files", (toolId) => {
  it("merges every file the person edits too, and writes whole only aidd's own", () => {
    const { shared, aidds, merged, writtenWhole, sections } = declaredOwnership(toolId);

    for (const path of shared) {
      expect(
        sections.some((section) => section.writes(path)),
        path
      ).toBe(true);
      expect(writtenWhole, path).not.toContain(path);
    }
    for (const file of merged) {
      expect(mergesIntoFile(file.mergeStrategy), file.relativePath).toBe(true);
      expect(aidds, file.relativePath).not.toContain(file.relativePath);
    }
  });

  it("writes and records only declared files, one the person edits never as whole", async () => {
    const deps = await buildInstallationDeps({ tools: TOOLS });
    await initAndInstall(deps, PROJECT_ROOT, toolId);
    const { shared, aidds, merged } = declaredOwnership(toolId);
    const mergedPaths = merged.map((file) => file.relativePath);
    const manifest = await deps.manifestRepo.load();

    const written = deps.fs
      .listAll()
      .map((path) => posixRelative(PROJECT_ROOT, path, process.platform))
      .filter(
        (path) => !path.startsWith("..") && !path.startsWith(".aidd/") && path !== ".gitignore"
      );
    const recordedWhole = (manifest?.getToolFiles(toolId) ?? []).map((file) => file.relativePath);

    expect(
      written.filter((path) => !aidds.includes(path) && !mergedPaths.includes(path))
    ).toStrictEqual([]);
    expect(
      recordedWhole.filter((path) => [...shared, ...mergedPaths].includes(path))
    ).toStrictEqual([]);
  });
});

/** The tools whose main session aidd points, in the host's own user settings file. */
const MAIN_SESSIONS = TOOLS.idsInCanonicalOrder("ai").flatMap((toolId) => {
  const models = TOOLS.aiProfile(toolId).agentModels();
  const main = models?.mainSettings() ?? null;
  return models === null || main === null ? [] : [{ toolId, models, file: main.file }];
});

describe("the hosts' user settings", () => {
  it.each(MAIN_SESSIONS)(
    "$toolId's are written key by key, the person's file back as it was once aidd's keys go",
    ({ toolId, models, file }) => {
      const path = `/home/.${toolId}/${file}`;
      const theirs = '{\n  // mine\n  "mine": 1,\n  "model": "theirs"\n}\n';
      const values = models.mainSettingsValues(models.providers()[0] ?? "");

      const installed = jsoncMainSessionSettings.planInstall({
        path,
        content: theirs,
        values,
        record: undefined,
      });
      if ("refused" in installed) throw new Error(installed.refused);

      expect(installed.content).toContain('"mine": 1');
      expect(
        jsoncMainSessionSettings.planRemoval(installed.content, installed.record)
      ).toStrictEqual({
        content: theirs,
      });
    }
  );

  it("names no main session for codex, so aidd never writes $CODEX_HOME/config.toml", () => {
    expect(MAIN_SESSIONS.map(({ toolId }) => toolId)).not.toContain("codex");
  });
});
