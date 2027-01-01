const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const SCRIPT = path.resolve(__dirname, "..", "sync-generated-docs.mjs");

const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

/** A tree with one tool in the support record and both documents emptied. */
function scratchTree() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-sync-docs-"));
  const write = (file, content) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  };
  write(
    "cli/tests/golden/snapshots/tool-support/surface.json",
    JSON.stringify([
      {
        id: "claude",
        name: "Claude Code",
        directory: ".claude/",
        pluginMode: "native",
        nativeCli: "claude",
        pluginTree: null,
        hostedCatalog: true,
        memoryFiles: ["CLAUDE.md"],
        everyProject: "yes",
        builds: {
          marketplace: { skills: "yes", agents: "yes", mcp: "yes", hooks: "bridge", rules: "no", commands: "no" },
          flat: { skills: "yes", agents: "yes", mcp: "no", hooks: "bridge", rules: "no", commands: "no" },
        },
      },
      {
        id: "codex",
        name: "Codex",
        directory: ".codex/",
        pluginMode: "native",
        nativeCli: "codex",
        pluginTree: ".agents/plugins/",
        hostedCatalog: false,
        memoryFiles: ["AGENTS.md", "codex.json"],
        everyProject: "no-hooks",
        builds: {
          flat: { skills: "yes", agents: "yes", mcp: "no", hooks: "bridge", rules: "no", commands: "no" },
        },
      },
    ])
  );
  write("docs/COMPATIBILITY.md", "<!--support:start-->\n<!--support:end-->\n<!--scope:start-->\n<!--scope:end-->\n");
  write("README.md", "<!--tools:start-->\n<!--tools:end-->\n");
  return root;
}

test("an empty block is reported stale, and syncing fills it from the support record", () => {
  const root = scratchTree();
  try {
    assert.equal(run(["--check", "--root", root]).status, 1);

    assert.equal(run(["--root", root]).status, 0);
    const compatibility = fs.readFileSync(path.join(root, "docs/COMPATIBILITY.md"), "utf8");
    assert.match(compatibility, /\| Claude Code \| `\.claude\/` \| ✅ \| ✅ \| ✅ \| ✅ \| ✅ \| Marketplace only \| Some events \|/);
    assert.match(compatibility, /\| Codex \| `\.codex\/` \| Plugin directory `\.agents\/plugins\/` \| ❌ \| ✅ \|/);
    assert.doesNotMatch(compatibility, /Rules|Commands/);
    assert.match(compatibility, /\| Claude Code \| `CLAUDE\.md` \| ✅ \|/);
    assert.match(compatibility, /\| Codex \| `AGENTS\.md`, `codex\.json` \| No hooks \|/);
    const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
    assert.match(readme, /<tr><td><b>Claude Code<\/b><\/td><td align="center">✅<\/td><td align="center">✅<\/td><td align="center">✅<\/td><\/tr>/);

    assert.equal(run(["--check", "--root", root]).status, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a hand-edited row is overwritten rather than kept", () => {
  const root = scratchTree();
  try {
    run(["--root", root]);
    const file = path.join(root, "docs/COMPATIBILITY.md");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("Claude Code", "Claude"));

    assert.equal(run(["--check", "--root", root]).status, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

for (const field of ["memoryFiles", "everyProject"]) {
  test(`a tool recorded without ${field} is refused, never rendered as an empty cell`, () => {
    const root = scratchTree();
    try {
      const file = path.join(root, "cli/tests/golden/snapshots/tool-support/surface.json");
      const record = JSON.parse(fs.readFileSync(file, "utf8"));
      delete record[1][field];
      fs.writeFileSync(file, JSON.stringify(record));

      const result = run(["--root", root]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, new RegExp(`Codex has no ${field}`));
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}
