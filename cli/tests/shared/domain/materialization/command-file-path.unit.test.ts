import { describe, expect, it } from "vitest";
import {
  flatArtifactLayout,
  flatSectionPath,
  ownsFlatArtifact,
} from "../../../../src/shared/domain/materialization/flat-paths.js";

describe("a command at the top of a commands folder a layout names", () => {
  const prompts = flatArtifactLayout(".kiro/", {
    skills: "single-level",
    commandsDir: ".kiro/prompts/",
    agent: { ext: ".md" },
  });

  it("is named after its plugin and its file, whichever folder the plugin kept it in", () => {
    const place = (name: string) =>
      flatSectionPath(prompts, "commands", { plugin: "aidd-dev", name });

    expect([place("commands/01_plan/plan.md"), place("plan.md")]).toStrictEqual([
      ".kiro/prompts/aidd-dev-plan.md",
      ".kiro/prompts/aidd-dev-plan.md",
    ]);
  });

  it("is owned by the plugin whose name prefixes it, and only by it", () => {
    expect([
      ownsFlatArtifact(prompts, ".kiro/prompts/aidd-dev-plan.md", "aidd-dev"),
      ownsFlatArtifact(prompts, ".kiro/prompts/aidd-dev-plan.md", "aidd-pm"),
      ownsFlatArtifact(prompts, ".kiro/prompts/aiddx-plan.md", "aidd"),
    ]).toStrictEqual([true, false, false]);
  });
});
