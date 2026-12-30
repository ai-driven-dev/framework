import { describe, expect, it } from "vitest";
import { StampMachineTools } from "../../../../../src/contexts/installation/application/install/stamp-machine-tools.use-case.js";
import { Manifest } from "../../../../../src/contexts/installation/domain/manifest.js";
import { InMemoryManifestRepository } from "../../../../shared/testing/in-memory-manifest-repository.fake.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";

function setup(seed: Manifest | null) {
  const repo = new InMemoryManifestRepository(seed);
  return { repo, useCase: new StampMachineTools(repo, "9.9.9") };
}

describe("stamping the running version on the machine's tools", () => {
  it("restamps a tool recorded under another version", async () => {
    const seed = Manifest.create();
    seed.addTool(TOOL.claude, "1.0.0", []);
    const { repo, useCase } = setup(seed);

    await useCase.execute({ toolIds: [TOOL.claude] });

    expect(repo.getCurrent()?.getToolVersion(TOOL.claude)).toBe("9.9.9");
    expect(repo.saveCount).toBe(1);
  });

  it("adds no tool the machine does not hold, and saves nothing when nothing changed", async () => {
    const seed = Manifest.create();
    seed.addTool(TOOL.claude, "9.9.9", []);
    const { repo, useCase } = setup(seed);

    await useCase.execute({ toolIds: [TOOL.claude, TOOL.opencode] });

    expect(repo.getCurrent()?.getInstalledToolIds()).toEqual([TOOL.claude]);
    expect(repo.saveCount).toBe(0);
  });

  it("does nothing when the machine keeps no manifest", async () => {
    const { repo, useCase } = setup(null);

    await useCase.execute({ toolIds: [TOOL.claude] });

    expect(repo.getCurrent()).toBeNull();
    expect(repo.saveCount).toBe(0);
  });
});
