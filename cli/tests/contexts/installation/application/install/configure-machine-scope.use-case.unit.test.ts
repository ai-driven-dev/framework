import { describe, expect, it } from "vitest";
import { ConfigureMachineScope } from "../../../../../src/contexts/installation/application/install/configure-machine-scope.use-case.js";
import { Manifest } from "../../../../../src/contexts/installation/domain/manifest.js";
import { RecordedPlugin } from "../../../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import { FileHash } from "../../../../../src/shared/domain/file-hash.js";
import { InstallationFile } from "../../../../../src/shared/domain/installation-file.js";
import { InMemoryManifestRepository } from "../../../../shared/testing/in-memory-manifest-repository.fake.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";

function setup(seed: Manifest | null = null) {
  const repo = new InMemoryManifestRepository(seed);
  return { repo, useCase: new ConfigureMachineScope(repo, "9.9.9") };
}

const aRecordedPlugin = (name: string) =>
  RecordedPlugin.fromJSON({
    name,
    source: { kind: "github", repo: "owner/plugin" },
    version: "1.0.0",
    strict: false,
    files: {},
    scope: "user",
  });

const aFile = (relativePath: string) =>
  new InstallationFile({ relativePath, content: "x", hash: new FileHash("a".repeat(32)) });

const held = async (created: boolean) => created;

describe("configuring the machine scope", () => {
  describe("given no machine manifest", () => {
    it("creates it and tells the body it did", async () => {
      const { repo, useCase } = setup();

      expect(await useCase.execute({ toolIds: [], whileHeld: held })).toBe(true);
      expect(repo.getCurrent()).not.toBeNull();
    });
  });

  describe("given a machine manifest", () => {
    it("leaves it alone and tells the body it was there", async () => {
      const { repo, useCase } = setup(Manifest.create());

      expect(await useCase.execute({ toolIds: [], whileHeld: held })).toBe(false);
      expect(repo.saveCount).toBe(0);
    });

    it("adds each requested tool with no files, under the running version", async () => {
      const { repo, useCase } = setup(Manifest.create());

      await useCase.execute({ toolIds: [TOOL.claude, TOOL.opencode], whileHeld: held });

      const manifest = repo.getCurrent();
      expect(manifest?.getInstalledToolIds()).toEqual([TOOL.claude, TOOL.opencode]);
      expect(manifest?.getToolVersion(TOOL.claude)).toBe("9.9.9");
      expect(repo.saveCount).toBe(1);
    });

    it("restamps a tool recorded under an older version with the running one, keeping what it holds", async () => {
      const seed = Manifest.create();
      seed.addTool(TOOL.claude, "1.0.0", [aFile(".claude/settings.json")]);
      seed.addPlugin(TOOL.claude, aRecordedPlugin("aidd-dev"));
      const { repo, useCase } = setup(seed);

      await useCase.execute({ toolIds: [TOOL.claude], whileHeld: held });

      expect(repo.getCurrent()?.getToolVersion(TOOL.claude)).toBe("9.9.9");
      expect(
        repo
          .getCurrent()
          ?.getPlugins(TOOL.claude)
          .map((plugin) => plugin.name)
      ).toEqual(["aidd-dev"]);
      expect(
        repo
          .getCurrent()
          ?.getToolFiles(TOOL.claude)
          .map((file) => file.relativePath)
      ).toEqual([".claude/settings.json"]);
      expect(repo.saveCount).toBe(1);
    });

    it("does not save when every requested tool is recorded under the running version", async () => {
      const seed = Manifest.create();
      seed.addTool(TOOL.claude, "9.9.9", []);
      const { repo, useCase } = setup(seed);

      await useCase.execute({ toolIds: [TOOL.claude], whileHeld: held });

      expect(repo.saveCount).toBe(0);
    });
  });

  it("runs the body holding the machine lock and returns its result", async () => {
    const { repo, useCase } = setup();

    const result = await useCase.execute({
      toolIds: [TOOL.claude],
      whileHeld: async () => repo.getCurrent()?.getInstalledToolIds(),
    });

    expect(result).toEqual([TOOL.claude]);
  });
});
