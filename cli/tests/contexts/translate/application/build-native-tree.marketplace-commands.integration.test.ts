import { describe, expect, it } from "vitest";
import { buildContractOf } from "../../../shared/testing/build-contract-of.builder.js";
import { CapturingLogger } from "../../../shared/testing/capturing-logger.fake.js";
import { mergingFiles } from "../../../shared/testing/merging-files.builder.js";
import { registeredTools, TOOL } from "../../../shared/testing/registered-tools.builder.js";
import {
  makeAssetProvider,
  makeSeededFs,
  makeValidator,
  OUT_DIR,
  SOURCE_DIR,
} from "../testing/build-native-tree-world.builder.js";
import { buildTree } from "../testing/build-tree.builder.js";
import { minimalSchemas } from "../testing/schema-provider.builder.js";

type Target =
  | typeof TOOL.claude
  | typeof TOOL.cursor
  | typeof TOOL.copilot
  | typeof TOOL.kimi
  | typeof TOOL.antigravity
  | typeof TOOL.codex;

async function buildMarketplace(target: Target) {
  const fs = await makeSeededFs();
  const logger = new CapturingLogger();
  const build = buildTree(
    mergingFiles(fs),
    makeValidator(),
    makeAssetProvider(),
    logger,
    buildContractOf(registeredTools(), target, "marketplace"),
    "marketplace",
    false,
    minimalSchemas
  );
  await build.execute({ sourceDir: SOURCE_DIR, outDir: OUT_DIR, target: target });
  return { fs, logger };
}

describe.each([
  { name: "claude", target: TOOL.claude, manifest: ".claude-plugin/plugin.json", names: false },
  { name: "cursor", target: TOOL.cursor, manifest: ".cursor-plugin/plugin.json", names: false },
  { name: "copilot", target: TOOL.copilot, manifest: ".plugin/plugin.json", names: true },
  { name: "kimi", target: TOOL.kimi, manifest: ".kimi-plugin/plugin.json", names: true },
])("a marketplace build of the commands of a plugin for $name", ({ target, manifest, names }) => {
  it("writes the command in the plugin's commands folder, and does not warn it skipped it", async () => {
    const { fs, logger } = await buildMarketplace(target);

    expect(fs.getFile(`${OUT_DIR}/plugins/aidd-test/commands/04_code/implement.md`)).toContain(
      "Implement the feature described in $ARGUMENTS."
    );
    expect(logger.warnMessages.filter((line) => line.includes("commands/"))).toEqual([]);
  });

  it("names the folder in the manifest only for a host that loads it from there", async () => {
    const { fs } = await buildMarketplace(target);
    const written = JSON.parse(fs.getFile(`${OUT_DIR}/plugins/aidd-test/${manifest}`) ?? "{}");

    expect(written.commands).toBe(names ? "./commands/" : undefined);
  });
});

describe.each([
  { name: "antigravity", target: TOOL.antigravity },
  { name: "codex", target: TOOL.codex },
])(
  "a marketplace build of the commands of a plugin for $name, whose plugins load no command",
  ({ target }) => {
    const SKILL = `${OUT_DIR}/plugins/aidd-test/skills/aidd-test-implement/SKILL.md`;

    it("writes the command as a skill of the plugin, named for its folder, and does not warn it skipped it", async () => {
      const { fs, logger } = await buildMarketplace(target);
      const written = fs.getFile(SKILL) ?? "";

      expect(written).toContain("name: 'aidd-test-implement'");
      expect(written).toContain("Implement the feature described in $ARGUMENTS.");
      expect(
        fs.listUnder(`${OUT_DIR}/plugins/aidd-test`).some((path) => path.includes("/commands/"))
      ).toBe(false);
      expect(logger.warnMessages.filter((line) => line.includes("commands/"))).toEqual([]);
    });
  }
);
