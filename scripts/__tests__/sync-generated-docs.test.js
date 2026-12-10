const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const SCRIPT = path.resolve(__dirname, "..", "sync-generated-docs.mjs");

const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

/** A Limits row for each surface the fixture's tools do not carry. */
const LIMIT_ROWS = [
  ["claude", "rules"],
  ["claude", "commands"],
  ["claude", "mcp"],
  ["codex", "mcp"],
  ["codex", "rules"],
  ["codex", "commands"],
  ["codex", "catalog"],
]
  .map(([tool, surface]) => `| <!--limit:${tool}:${surface}--> A limit | What it means |`)
  .join("\n");

/** A tree with two tools in the support record, each surface they lack explained, both documents emptied. */
function scratchTree(limitRows = LIMIT_ROWS, matrixHosts = ["claude"], { codexPluginTree = ".agents/plugins/", codexMarketplace = false } = {}) {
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
        pluginTree: codexPluginTree,
        hostedCatalog: false,
        builds: {
          ...(codexMarketplace ? { marketplace: { skills: "yes", agents: "yes", mcp: "no", hooks: "bridge", rules: "no", commands: "no" } } : {}),
          flat: { skills: "yes", agents: "yes", mcp: "no", hooks: "bridge", rules: "no", commands: "no" },
        },
      },
    ])
  );
  write(
    "docs/COMPATIBILITY.md",
    `<!--support:start-->\n<!--support:end-->\n\n## Limits\n\n| Limit | What it means for you |\n| --- | --- |\n${limitRows}\n`
  );
  write("README.md", "<!--tools:start-->\n<!--tools:end-->\n");
  write(
    ".github/workflows/cli-ci.yml",
    `jobs:\n  host-contract:\n    strategy:\n      matrix:\n        include:\n${matrixHosts.map((host) => `          - { host: ${host}, package: "pkg-${host}" }`).join("\n")}\n`
  );
  for (const fixture of ["claude-2.1.333", "codex-0.172.0"]) write(`cli/tests/fixtures/hosts/${fixture}/observations.json`, "{}");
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

test("a surface a tool does not carry, with no Limits row, fails the sync naming the tool and the surface", () => {
  const root = scratchTree(LIMIT_ROWS.replace(/^.*limit:codex:commands.*\n?/m, ""));
  try {
    for (const args of [["--root", root], ["--check", "--root", root]]) {
      const result = run(args);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Codex: no Limits row for commands/);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a Limits row for a tool, or a surface, other than the missing one does not explain it", () => {
  const root = scratchTree(LIMIT_ROWS.replace("limit:codex:commands", "limit:claude:skills"));
  try {
    assert.match(run(["--root", root]).stderr, /Codex: no Limits row for commands/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

const syncedRows = (root) => {
  run(["--root", root]);
  return fs.readFileSync(path.join(root, "docs/COMPATIBILITY.md"), "utf8");
};

test("a host the matrix replays, with a fixture, shows its fixture version; a fixture outside the matrix reads unverified", () => {
  const root = scratchTree();
  try {
    const compatibility = syncedRows(root);
    assert.match(compatibility, /\| Install verified on \|/);
    assert.match(compatibility, /\| Claude Code \|.*\| 2\.1\.333 \|\n/);
    assert.match(compatibility, /\| Codex \|.*\| unverified \|\n/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a matrix host without a fixture reads unverified, and adding the host to the matrix changes the cell on the next sync", () => {
  const root = scratchTree(LIMIT_ROWS, ["claude", "codex"]);
  try {
    fs.rmSync(path.join(root, "cli/tests/fixtures/hosts/codex-0.172.0"), { recursive: true });
    assert.match(syncedRows(root), /\| Codex \|.*\| unverified \|\n/);

    fs.mkdirSync(path.join(root, "cli/tests/fixtures/hosts/codex-0.172.0"));
    assert.match(syncedRows(root), /\| Codex \|.*\| 0\.172\.0 \|\n/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a host recorded twice shows its newest version, ordered by numeric parts", () => {
  const root = scratchTree();
  try {
    for (const fixture of ["claude-2.1.99", "claude-2.1.1000"]) {
      fs.mkdirSync(path.join(root, "cli/tests/fixtures/hosts", fixture), { recursive: true });
    }
    assert.match(syncedRows(root), /\| Claude Code \|.*\| 2\.1\.1000 \|\n/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a tool whose host adds no hosted catalog, with no Limits row, fails the sync naming the tool and the column", () => {
  const root = scratchTree(LIMIT_ROWS.replace(/^.*limit:codex:catalog.*\n?/m, ""));
  try {
    const result = run(["--root", root]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Codex: no Limits row for catalog/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a tool with no marketplace at all is explained by one marketplace row, not also by a catalog row", () => {
  const root = scratchTree(LIMIT_ROWS, ["claude"], { codexPluginTree: null, codexMarketplace: false });
  try {
    const result = run(["--root", root]);
    assert.match(result.stderr, /Codex: no Limits row for marketplace/);
    assert.doesNotMatch(result.stderr, /Codex: no Limits row for catalog/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
