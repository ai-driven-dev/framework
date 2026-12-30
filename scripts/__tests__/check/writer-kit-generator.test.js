const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const generator = require("../../check/generators/writer-kit.cjs");

const KIT = "scripts/writer-kit";
const SKILL = "plugins/demo/skills/01-write";

function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-writer-kit-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return { root, read: (file) => fs.readFileSync(path.join(root, file), "utf8"), exists: (file) => fs.existsSync(path.join(root, file)) };
}

const kit = {
  [`${KIT}/cli.cjs`]: "module.exports = 'cli';\n",
  [`${KIT}/project-files.cjs`]: "require(\"./cli.cjs\");\nmodule.exports = 'files';\n",
  [`${KIT}/yaml.cjs`]: "module.exports = 'yaml';\n",
};

test("copies each kit file a skill script requires, with the kit files it requires in turn", (t) => {
  const { root, read, exists } = fixture(t, { ...kit, [`${SKILL}/scripts/write-demo.cjs`]: "require(\"./lib/project-files.cjs\");\n" });
  assert.deepEqual(generator.run({ root, write: false }), [`${SKILL}/scripts/lib/cli.cjs`, `${SKILL}/scripts/lib/project-files.cjs`]);
  assert.equal(exists(`${SKILL}/scripts/lib/cli.cjs`), false);
  generator.run({ root, write: true });
  assert.equal(read(`${SKILL}/scripts/lib/project-files.cjs`), kit[`${KIT}/project-files.cjs`]);
  assert.equal(exists(`${SKILL}/scripts/lib/yaml.cjs`), false);
  assert.deepEqual(generator.run({ root, write: false }), []);
});

test("rewrites a stale copy and removes a kit file no script requires, leaving other lib files alone", (t) => {
  const { root, read, exists } = fixture(t, {
    ...kit,
    [`${SKILL}/scripts/write-demo.cjs`]: "require(\"./lib/cli.cjs\");\n",
    [`${SKILL}/scripts/lib/cli.cjs`]: "edited by hand\n",
    [`${SKILL}/scripts/lib/yaml.cjs`]: kit[`${KIT}/yaml.cjs`],
    [`${SKILL}/scripts/lib/engine.cjs`]: "the contract engine\n",
  });
  assert.deepEqual(generator.run({ root, write: false }), [`${SKILL}/scripts/lib/cli.cjs`, `${SKILL}/scripts/lib/yaml.cjs`]);
  generator.run({ root, write: true });
  assert.equal(read(`${SKILL}/scripts/lib/cli.cjs`), kit[`${KIT}/cli.cjs`]);
  assert.equal(exists(`${SKILL}/scripts/lib/yaml.cjs`), false);
  assert.equal(read(`${SKILL}/scripts/lib/engine.cjs`), "the contract engine\n");
});

test("names a required kit file that does not exist", (t) => {
  const { root } = fixture(t, { ...kit, [`${SKILL}/scripts/write-demo.cjs`]: "require(\"./lib/absent.cjs\");\n" });
  assert.deepEqual(generator.run({ root, write: false }), []);
  const withKitName = fixture(t, { [`${KIT}/cli.cjs`]: "require(\"./gone.cjs\");\n", [`${SKILL}/scripts/write-demo.cjs`]: "require(\"./lib/cli.cjs\");\n" });
  assert.deepEqual(generator.run({ root: withKitName.root, write: false }), [
    { problem: `${KIT}/cli.cjs requires ./gone.cjs, which ${KIT} does not hold` },
    `${SKILL}/scripts/lib/cli.cjs`,
  ]);
});
