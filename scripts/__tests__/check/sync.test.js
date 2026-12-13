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

const { RUNTIME_FILES, runtimeSource } = require("../../../plugins/aidd-context/skills/14-flow-generate/scripts/scaffold-flow.cjs");

/** The flow runtime source under `root`, each file naming itself. */
function writeRuntime() {
  const source = path.join(root, "plugins", "aidd-context", "skills", "14-flow-generate", "scripts");
  for (const file of RUNTIME_FILES.map(runtimeSource)) {
    fs.mkdirSync(path.dirname(path.join(source, file)), { recursive: true });
    fs.writeFileSync(path.join(source, file), `// ${file}\n`);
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

  it("refreshes in one pass a hook's copy of a flow's contract check, itself a copy of the runtime", () => {
    const source = writeRuntime();
    const flow = path.join(root, "plugins", "p", "skills", "flow", "scripts");
    fs.mkdirSync(flow, { recursive: true });
    fs.writeFileSync(path.join(flow, "flow-state.cjs"), "// old\n");
    fs.writeFileSync(path.join(flow, "contract.json"), JSON.stringify({ kind: "flow", unit: "file", scope: ["x/*.md"], rules: {} }));
    sync();
    fs.writeFileSync(path.join(source, "custom", "flow-graph.cjs"), "// edited\n");
    sync();
    assert.doesNotMatch(sync("--check").stdout, /differs/u);
  });

  describe("hook copies", () => {
    const plugin = () => path.join(root, "plugins", "p");
    const scope = () => {
      const contract = path.join(plugin(), "skills", "a", "scripts", "contract.json");
      fs.writeFileSync(contract, JSON.stringify({ scope: ["x/*.md"], rules: { R: { template: "../assets/t.md" } } }));
      fs.mkdirSync(path.join(plugin(), "skills", "a", "assets"), { recursive: true });
      fs.writeFileSync(path.join(plugin(), "skills", "a", "assets", "t.md"), "# t\n");
      wire("start", "mark", "check");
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

    it("copies of a skill's custom checks only those its rules name, with the ones they require", () => {
      scope();
      const skill = path.join(plugin(), "skills", "a", "scripts");
      const contract = JSON.parse(fs.readFileSync(path.join(skill, "contract.json"), "utf8"));
      contract.rules.C = { op: "custom", check: "used" };
      fs.writeFileSync(path.join(skill, "contract.json"), JSON.stringify(contract));
      fs.mkdirSync(path.join(skill, "custom"), { recursive: true });
      fs.writeFileSync(path.join(skill, "custom", "used.cjs"), 'require("./helper.cjs");\n');
      fs.writeFileSync(path.join(skill, "custom", "helper.cjs"), "\n");
      fs.writeFileSync(path.join(skill, "custom", "unused.cjs"), "\n");
      sync();
      const custom = path.join(plugin(), "hooks", "lib", "contracts", "a", "scripts", "custom");
      assert.deepEqual(fs.readdirSync(custom).sort(), ["helper.cjs", "used.cjs"]);
    });

    it("copies a contract once into a plugin whose skills ship byte-identical copies of it", () => {
      scope();
      const skill = (name) => path.join(plugin(), "skills", name);
      fs.cpSync(path.join(skill("a"), "scripts", "contract.json"), path.join(skill("b"), "scripts", "contract.json"));
      fs.cpSync(path.join(skill("a"), "assets"), path.join(skill("b"), "assets"), { recursive: true });
      sync();
      const contracts = path.join(plugin(), "hooks", "lib", "contracts");
      assert.ok(fs.existsSync(path.join(contracts, "a", "scripts", "contract.json")));
      assert.equal(fs.existsSync(path.join(contracts, "b")), false);
      assert.equal(sync("--check").status, 0);
    });

    it("names each goal the plugin's hooks.json does not call, and a Stop relayed by another hook script passes", () => {
      scope();
      wire("start");
      const run = sync();
      assert.equal(run.status, 1);
      assert.match(run.stdout, /plugins\/p\/hooks\/hooks\.json does not call artifacts\.cjs mark \(PostToolUse\)/u);
      assert.match(run.stdout, /does not call artifacts\.cjs check \(Stop\)/u);
      wire("start", "mark");
      fs.writeFileSync(path.join(plugin(), "hooks", "memory.cjs"), 'require("./artifacts.cjs");\n');
      assert.equal(sync("--check").status, 0);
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
