import { relative } from "node:path";
import { describe, expect, it } from "vitest";
import { mergesIntoFile } from "../../src/shared/domain/merge.js";
import {
  buildInstallationDeps,
  initAndInstall,
} from "../shared/testing/installation-deps.builder.js";
import { registeredTools } from "../shared/testing/registered-tools.builder.js";

const PROJECT_ROOT = "/project";
const TOOLS = registeredTools();

/** What a profile declares about each config file it writes: aidd's whole, or shared with the person. */
function declaredOwnership(toolId: string) {
  const profile = TOOLS.profile(toolId);
  const shared = profile.configWrites().map((write) => write.capability.fileOf("{}"));
  const whole = profile.kind === "ai" ? Object.values(profile.configFiles()) : [];
  return { shared, whole };
}

describe.each(TOOLS.idsInCanonicalOrder())("%s's config files", (toolId) => {
  it("merges every file it shares with the person, never writing one whole", () => {
    const { shared, whole } = declaredOwnership(toolId);

    for (const file of shared)
      expect(mergesIntoFile(file.mergeStrategy), file.relativePath).toBe(true);
    expect(whole.filter((path) => shared.some((file) => file.relativePath === path))).toStrictEqual(
      []
    );
  });

  it("writes and records only files its profile declares, a shared one never as whole", async () => {
    const deps = await buildInstallationDeps({ tools: TOOLS });
    await initAndInstall(deps, PROJECT_ROOT, toolId);
    const { shared, whole } = declaredOwnership(toolId);
    const sharedPaths = shared.map((file) => file.relativePath);
    const manifest = await deps.manifestRepo.load();

    const written = deps.fs
      .listAll()
      .map((path) => relative(PROJECT_ROOT, path))
      .filter(
        (path) => !path.startsWith("..") && !path.startsWith(".aidd/") && path !== ".gitignore"
      );
    const recordedWhole = (manifest?.getToolFiles(toolId) ?? []).map((file) => file.relativePath);

    expect(
      written.filter((path) => !whole.includes(path) && !sharedPaths.includes(path))
    ).toStrictEqual([]);
    expect(recordedWhole.filter((path) => sharedPaths.includes(path))).toStrictEqual([]);
  });
});
