const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const generator = require("../../check/generators/shared-source.cjs");

const OWNER = "plugins/aidd-orchestrator/skills/01-sdlc";
const TAKER = "plugins/aidd-orchestrator/skills/04-small-change";
const OTHER = "plugins/aidd-orchestrator/skills/03-fix-bug";
const LINK = "- Write source.md from [source-template.md](../assets/source-template.md).\n";

function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-shared-source-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return { root, read: (file) => fs.readFileSync(path.join(root, file), "utf8"), exists: (file) => fs.existsSync(path.join(root, file)) };
}

const owned = Object.fromEntries(generator.FILES.map((file) => [`${OWNER}/${file}`, `// ${file}\n`]));

test("copies the source kit of its owner into each other flow whose actions link its template, and nowhere else", (t) => {
  const { root, read, exists } = fixture(t, { ...owned, [`${TAKER}/actions/01-frame.md`]: LINK, [`${OTHER}/actions/01-diagnose.md`]: "no link\n" });
  assert.deepEqual(generator.run({ root, write: false }), generator.FILES.map((file) => `${TAKER}/${file}`));
  generator.run({ root, write: true });
  for (const file of generator.FILES) assert.equal(read(`${TAKER}/${file}`), owned[`${OWNER}/${file}`]);
  assert.equal(exists(`${OTHER}/assets/source-template.md`), false);
  assert.deepEqual(generator.run({ root, write: false }), []);
});

test("rewrites a copy edited by hand", (t) => {
  const { root, read } = fixture(t, { ...owned, [`${TAKER}/actions/01-frame.md`]: LINK, [`${TAKER}/assets/source-template.md`]: "edited\n" });
  generator.run({ root, write: true });
  assert.equal(read(`${TAKER}/assets/source-template.md`), owned[`${OWNER}/assets/source-template.md`]);
});
