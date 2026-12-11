const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { ENGINE_FILES } = require("../../check/engine/sync.cjs");

const SYNC = path.resolve(__dirname, "../../check/engine/sync.cjs");

/** The vendored engine copies: sync writes them, --check reads only and names the stale ones. */

let root;
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "contract-sync-"));
  for (const skill of ["a", "b"]) {
    fs.mkdirSync(path.join(root, "plugins", "p", "skills", skill, "scripts"), { recursive: true });
    fs.writeFileSync(path.join(root, "plugins", "p", "skills", skill, "scripts", "contract.json"), "{}");
  }
  fs.mkdirSync(path.join(root, "plugins", "p", "skills", "none"), { recursive: true });
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

const sync = (...args) => spawnSync(process.execPath, [SYNC, ...args, "--root", root], { encoding: "utf8" });

const OWNER_LINE = 'const OWNER = "project";';
const { RUNTIME_FILES, runtimeSource } = require("../../../plugins/aidd-context/skills/14-flow-generate/scripts/scaffold-flow.cjs");
const FLOW_RUN = "flow-run.cjs";

/** The flow runtime source under `root`, each file naming itself; flow-run.cjs carries the owner line sync stamps. */
function writeRuntime() {
  const source = path.join(root, "plugins", "aidd-context", "skills", "14-flow-generate", "scripts");
  for (const file of RUNTIME_FILES.map(runtimeSource)) {
    fs.mkdirSync(path.dirname(path.join(source, file)), { recursive: true });
    fs.writeFileSync(path.join(source, file), file === FLOW_RUN ? `${OWNER_LINE}\n` : `// ${file}\n`);
  }
  return source;
}
const copy = (skill, name = "engine.cjs") => path.join(root, "plugins", "p", "skills", skill, "scripts", "lib", name);

describe("contract sync", () => {
  it("--check names every missing copy and writes nothing", () => {
    const run = sync("--check");
    assert.equal(run.status, 1);
    assert.equal(run.stdout.trim().split("\n").length, 2 * ENGINE_FILES.length);
    assert.equal(fs.existsSync(copy("a")), false);
  });

  it("copies the engine into each skill holding a contract and nowhere else", () => {
    assert.equal(sync().status, 0);
    for (const name of ENGINE_FILES) assert.ok(fs.readFileSync(copy("b", name)).equals(fs.readFileSync(path.resolve(__dirname, "../../check/engine", name))));
    assert.equal(fs.existsSync(path.join(root, "plugins", "p", "skills", "none", "scripts")), false);
    assert.equal(sync("--check").status, 0);
  });

  it("--check exits 1 and names the copy after an edit, and the sync repairs it", () => {
    sync();
    fs.appendFileSync(copy("a", "ops.cjs"), "// edited\n");
    const run = sync("--check");
    assert.equal(run.status, 1);
    assert.match(run.stdout, /skills\/a\/scripts\/lib\/ops\.cjs differs/u);
    assert.equal(sync().status, 0);
    assert.equal(sync("--check").status, 0);
  });

  it("refreshes the flow runtime only in a flow that already holds it", () => {
    writeRuntime();
    const flow = path.join(root, "plugins", "p", "skills", "none", "scripts");
    fs.mkdirSync(flow, { recursive: true });
    fs.writeFileSync(path.join(flow, "flow-state.cjs"), "// old\n");
    const run = sync("--check");
    assert.match(run.stdout, /skills\/none\/scripts\/flow-state\.cjs differs from the flow runtime/u);
    assert.match(run.stdout, /skills\/none\/scripts\/custom\/flow-graph\.cjs differs from the flow runtime/u);
    sync();
    assert.equal(fs.readFileSync(path.join(flow, "custom", "flow-graph.cjs"), "utf8"), `// ${path.join("custom", "flow-graph.cjs")}\n`);
    assert.equal(fs.readFileSync(path.join(flow, "flow-contract.json"), "utf8"), "// contract.json\n", "the contract travels under a name no contract discovery picks up");
    assert.equal(fs.existsSync(path.join(flow, "contract.json")), false);
    assert.equal(fs.existsSync(path.join(root, "plugins", "p", "skills", "a", "scripts", "flow-state.cjs")), false);
  });

  it("gives every plugin owning flows the hold hook and the run helper, and names one that does not call it", () => {
    writeRuntime();
    const flow = path.join(root, "plugins", "p", "skills", "none", "scripts");
    fs.mkdirSync(flow, { recursive: true });
    fs.writeFileSync(path.join(flow, "flow-state.cjs"), "// old\n");
    const hooks = path.join(root, "plugins", "p", "hooks");
    const run = sync();
    assert.equal(run.status, 1);
    assert.ok(run.stdout.includes('plugins/p/hooks/hooks.json does not call flow-hold.cjs stop: add a Stop entry running node "${CLAUDE_PLUGIN_ROOT}/hooks/flow-hold.cjs" stop'), run.stdout);
    const hookSource = fs.readFileSync(path.resolve(__dirname, "../../check/engine/flow-hold.cjs"), "utf8");
    assert.equal(fs.readFileSync(path.join(hooks, "flow-hold.cjs"), "utf8"), hookSource);
    assert.equal(fs.readFileSync(path.join(hooks, FLOW_RUN), "utf8"), 'const OWNER = "p";\n');
    assert.equal(fs.readFileSync(path.join(root, "plugins", "aidd-context", "hooks", FLOW_RUN), "utf8"), `${OWNER_LINE}\n`, "the generator's plugin holds project flows");
    assert.ok(fs.existsSync(path.join(hooks, "lib", "host.cjs")));
    assert.ok(fs.existsSync(path.join(hooks, "lib", "hook-state.cjs")), "the hold shares the hooks' git budget");
    fs.writeFileSync(path.join(hooks, "hooks.json"), JSON.stringify(['node "${CLAUDE_PLUGIN_ROOT}/hooks/flow-hold.cjs" stop']));
    fs.mkdirSync(path.join(root, "plugins", "aidd-context", "hooks"), { recursive: true });
    fs.writeFileSync(path.join(root, "plugins", "aidd-context", "hooks", "memory.cjs"), 'require("./flow-hold.cjs");\n');
    assert.equal(sync("--check").status, 0);
    fs.rmSync(path.join(flow, "flow-state.cjs"));
    const orphans = sync("--check").stdout;
    assert.match(orphans, /plugins\/p\/hooks\/flow-hold\.cjs has no source/u);
    sync();
    assert.equal(fs.existsSync(path.join(hooks, "flow-hold.cjs")), false);
  });

  describe("hook copies", () => {
    const plugin = () => path.join(root, "plugins", "p");
    const scope = (globs = ["aidd_docs/**/x.md"]) => {
      const contract = path.join(plugin(), "skills", "a", "scripts", "contract.json");
      fs.writeFileSync(contract, JSON.stringify({ scope: globs, rules: { R: { template: "../assets/t.md" } } }));
      fs.mkdirSync(path.join(plugin(), "skills", "a", "assets"), { recursive: true });
      fs.writeFileSync(path.join(plugin(), "skills", "a", "assets", "t.md"), "# t\n");
      wire("start", "mark", "check", "gate");
    };
    const wire = (...goals) => {
      fs.mkdirSync(path.join(plugin(), "hooks"), { recursive: true });
      fs.writeFileSync(path.join(plugin(), "hooks", "hooks.json"), JSON.stringify(goals.map((goal) => `node "\${CLAUDE_PLUGIN_ROOT}/hooks/artifacts.cjs" ${goal}`)));
    };

    it("a plugin with a scoped contract gets artifacts.cjs and the contract, engine and named template", () => {
      scope();
      sync();
      const hooks = path.join(plugin(), "hooks");
      assert.ok(fs.existsSync(path.join(hooks, "artifacts.cjs")));
      for (const file of ["a/scripts/contract.json", "a/assets/t.md", ...ENGINE_FILES.map((name) => `lib/${name}`)]) assert.ok(fs.existsSync(path.join(hooks, "lib", "contracts", file)), file);
      assert.equal(fs.existsSync(path.join(hooks, "lib", "contracts", "a", "scripts", "lib")), false);
      assert.ok(fs.readFileSync(path.join(hooks, "lib", "host.cjs")).equals(fs.readFileSync(path.resolve(__dirname, "../../../cli/assets/hooks-runtime/host-claude.cjs"))));
      assert.ok(fs.readFileSync(path.join(hooks, "lib", "hook-state.cjs")).equals(fs.readFileSync(path.resolve(__dirname, "../../check/engine/hook-state.cjs"))));
      assert.equal(sync("--check").status, 0);
    });

    it("names each goal the plugin's hooks.json does not call, and a Stop relayed by another hook script passes", () => {
      scope();
      wire("start");
      const run = sync();
      assert.equal(run.status, 1);
      assert.match(run.stdout, /plugins\/p\/hooks\/hooks\.json does not call artifacts\.cjs mark \(PostToolUse\)/u);
      assert.match(run.stdout, /does not call artifacts\.cjs check \(Stop\)/u);
      assert.match(run.stdout, /does not call artifacts\.cjs gate \(PreToolUse\)/u);
      wire("start", "mark", "gate");
      fs.writeFileSync(path.join(plugin(), "hooks", "memory.cjs"), 'require("./artifacts.cjs");\n');
      assert.equal(sync("--check").status, 0);
    });

    it("wires the gate only where a contract can cover a file of a flow task folder, and names it wired or missing against that one rule", () => {
      // the scopes of a report a flow writes into its task folder, by file, by folder and by any depth
      for (const globs of [["aidd_docs/**/review.md"], ["aidd_docs/tasks/**/spec.md"], ["aidd_docs/**"], ["**/*-shadow-report.md"]]) {
        scope(globs);
        sync();
        wire("start", "mark", "check");
        assert.match(sync().stdout, /does not call artifacts\.cjs gate \(PreToolUse\)/u, JSON.stringify(globs));
        wire("start", "mark", "check", "gate");
        assert.equal(sync("--check").status, 0, JSON.stringify(globs));
      }
      // the scopes of an artifact a flow never writes there
      for (const globs of [["x/*.md"], ["aidd_docs/rules/*/*.md"], ["aidd_docs/backlog/stories/*.md"], [".claude/skills/*"]]) {
        scope(globs);
        sync();
        wire("start", "mark", "check");
        assert.equal(sync("--check").status, 0, JSON.stringify(globs));
        wire("start", "mark", "check", "gate");
        const run = sync("--check");
        assert.equal(run.status, 1, JSON.stringify(globs));
        assert.match(run.stdout, /plugins\/p\/hooks\/hooks\.json calls artifacts\.cjs gate \(PreToolUse\) but no contract of the plugin covers a flow task folder: drop that entry/u, JSON.stringify(globs));
      }
    });

    it("a plugin whose contracts have no scope gets nothing", () => {
      sync();
      assert.equal(fs.existsSync(path.join(plugin(), "hooks")), false);
    });

    for (const [name, source] of [
      ["host.cjs", "../../../cli/assets/hooks-runtime/host-claude.cjs"],
      ["hook-state.cjs", "../../check/engine/hook-state.cjs"],
    ]) {
      it(`a plugin whose hook requires lib/${name} gets it, and one that stops requiring it is named`, () => {
        fs.mkdirSync(path.join(plugin(), "hooks", "lib"), { recursive: true });
        fs.writeFileSync(path.join(plugin(), "hooks", "lib", "h.cjs"), `require("./${name}");\n`);
        sync();
        assert.ok(fs.readFileSync(path.join(plugin(), "hooks", "lib", name)).equals(fs.readFileSync(path.resolve(__dirname, source))));
        assert.equal(sync("--check").status, 0);
        fs.writeFileSync(path.join(plugin(), "hooks", "lib", "h.cjs"), "");
        assert.match(sync("--check").stdout, new RegExp(`hooks/lib/${name.replace(".", "\\.")} has no source`, "u"));
        sync();
        assert.equal(fs.existsSync(path.join(plugin(), "hooks", "lib", name)), false);
      });
    }

    it("names a plugin whose hooks.json wires more than one Stop command able to answer, and passes one", () => {
      const hooks = path.join(plugin(), "hooks");
      const stopOf = (...scripts) => ({ hooks: { Stop: scripts.map((script) => ({ hooks: [{ type: "command", command: `node "\${CLAUDE_PLUGIN_ROOT}/hooks/${script}" go` }] })) } });
      fs.mkdirSync(hooks, { recursive: true });
      for (const script of ["a.cjs", "b.cjs"]) fs.writeFileSync(path.join(hooks, script), 'require("./lib/host.cjs");\n');
      fs.writeFileSync(path.join(hooks, "quiet.cjs"), "");
      fs.writeFileSync(path.join(hooks, "hooks.json"), JSON.stringify(stopOf("a.cjs", "quiet.cjs")));
      sync();
      assert.equal(sync("--check").status, 0);
      fs.writeFileSync(path.join(hooks, "hooks.json"), JSON.stringify(stopOf("a.cjs", "b.cjs")));
      for (const run of [sync("--check"), sync()]) {
        assert.equal(run.status, 1);
        assert.match(run.stdout, /plugins\/p\/hooks\/hooks\.json wires 2 Stop commands that answer \(a\.cjs, b\.cjs\)/u);
      }
    });

    it("an orphan copy and a hook left without a scoped contract are named, then removed", () => {
      scope();
      sync();
      const orphan = path.join(plugin(), "hooks", "lib", "contracts", "gone", "x.md");
      fs.mkdirSync(path.dirname(orphan), { recursive: true });
      fs.writeFileSync(orphan, "");
      assert.match(sync("--check").stdout, /gone\/x\.md has no source/u);
      sync();
      assert.equal(fs.existsSync(path.dirname(orphan)), false);
      fs.writeFileSync(path.join(plugin(), "skills", "a", "scripts", "contract.json"), "{}");
      assert.match(sync("--check").stdout, /hooks\/artifacts\.cjs has no source/u);
      sync();
      assert.equal(fs.existsSync(path.join(plugin(), "hooks", "artifacts.cjs")), false);
      assert.equal(fs.existsSync(path.join(plugin(), "hooks", "lib", "contracts")), false);
    });
  });
});

describe("flow owner stamps", () => {
  it("names the plugin that ships a flow in its run helper, keeps the generator's own copy unstamped, and names a copy that lost its stamp", () => {
    const source = writeRuntime();
    const flow = path.join(root, "plugins", "p", "skills", "none", "scripts");
    fs.mkdirSync(flow, { recursive: true });
    fs.writeFileSync(path.join(flow, "flow-state.cjs"), "// old\n");
    sync();
    assert.equal(fs.readFileSync(path.join(flow, FLOW_RUN), "utf8"), 'const OWNER = "p";\n');
    assert.equal(fs.readFileSync(path.join(source, FLOW_RUN), "utf8"), 'const OWNER = "project";\n');
    fs.writeFileSync(path.join(flow, FLOW_RUN), 'const OWNER = "project";\n');
    assert.match(sync("--check").stdout, /skills\/none\/scripts\/flow-run\.cjs differs from the flow runtime/u);
  });
  it("refuses to sync a run helper that lost its owner line, rather than ship a flow no hook holds", () => {
    const source = writeRuntime();
    fs.writeFileSync(path.join(source, FLOW_RUN), "// no owner\n");
    const flow = path.join(root, "plugins", "p", "skills", "none", "scripts");
    fs.mkdirSync(flow, { recursive: true });
    fs.writeFileSync(path.join(flow, "flow-state.cjs"), "// old\n");
    const run = sync();
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /no line const OWNER = "project"; to stamp p into/u);
  });
});
