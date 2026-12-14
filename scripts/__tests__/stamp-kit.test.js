const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const root = path.resolve(__dirname, "../..");
const stampPath = path.join(root, "scripts/stamp-kit.js");
const targetsPath = path.join(root, "kits/aidd-sbx/targets.yaml");

const tools = () => Object.keys(yaml.load(fs.readFileSync(targetsPath, "utf8")));

function stamp(tool, dir) {
  execFileSync("node", [stampPath, tool, "1.2.3", "4.5.6", dir], { stdio: "pipe" });
  return yaml.load(fs.readFileSync(path.join(dir, "spec.yaml"), "utf8"));
}

/** Runs the merge command verbatim, pointed at fixture paths instead of its hardcoded
 * `/etc/claude-code/managed-settings.json` and `~agent/.claude/settings.json`. */
function runMerge(mergeCommand, managed, user) {
  const script = mergeCommand
    .replaceAll("/etc/claude-code/managed-settings.json", managed)
    .replaceAll("~agent/.claude/settings.json", user);
  execFileSync("sh", ["-c", script], { stdio: "pipe" });
}

function claudeMergeCommand() {
  return withTempDir((dir) => stamp("claude", path.join(dir, "kit")).setup.install[1].command);
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-kit-managed-settings-"));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("every target stamps a kit named after its agent, installed through the aidd CLI at the release", () => {
  for (const tool of tools()) {
    withTempDir((dir) => {
      const spec = stamp(tool, path.join(dir, "kit"));
      const command = spec.setup.install[0].command.replace(/\\\n\s*/g, "");

      assert.equal(spec.name, `aidd-sbx-${tool}`);
      assert.equal(spec.version, "1.2.3");
      assert.match(command, new RegExp(`@ai-driven-dev/cli@4\\.5\\.6 setup --global --source remote --ide ${tool} --plugins recommended --release "v1\\.2\\.3"`));
      assert.doesNotMatch(JSON.stringify(spec), /@TOOL@|@RELEASE@|@CLI@|claude plugin install|for plugin in/);
      assert.ok(spec.permissions.network.allow.includes("registry.npmjs.org"), "npx fetches the CLI from npm");
    });
  }
});

test("only a target that asks for it mirrors the install into managed settings", () => {
  const wanted = yaml.load(fs.readFileSync(targetsPath, "utf8"));
  for (const tool of tools()) {
    withTempDir((dir) => {
      const steps = stamp(tool, path.join(dir, "kit")).setup.install.length;
      assert.equal(steps, wanted[tool].managedSettings === true ? 2 : 1, tool);
    });
  }
});

test("the matrix lists every target", () => {
  const out = execFileSync("node", [stampPath, "--matrix"], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(out), tools());
});

test("an unknown target is refused", () => {
  assert.throws(() => execFileSync("node", [stampPath, "nope", "1.2.3", "4.5.6", os.tmpdir()], { stdio: "pipe" }));
});

test("the managed-settings merge adds the marketplace and plugins, keeping unrelated keys", () => {
  const mergeCommand = claudeMergeCommand();

  withTempDir((dir) => {
    const managed = path.join(dir, "managed.json");
    const user = path.join(dir, "user.json");
    fs.writeFileSync(managed, JSON.stringify({ unrelated: "kept" }));
    fs.writeFileSync(
      user,
      JSON.stringify({
        extraKnownMarketplaces: {
          "aidd-framework": { source: { source: "github", repo: "ai-driven-dev/framework" } },
        },
        enabledPlugins: {
          "aidd-context@aidd-framework": true,
          "aidd-dev@aidd-framework": true,
        },
      })
    );

    runMerge(mergeCommand, managed, user);

    const merged = JSON.parse(fs.readFileSync(managed, "utf8"));
    assert.equal(merged.unrelated, "kept");
    assert.ok(merged.extraKnownMarketplaces["aidd-framework"]);
    assert.equal(merged.enabledPlugins["aidd-context@aidd-framework"], true);
    assert.equal(merged.enabledPlugins["aidd-ui@aidd-framework"], undefined);
  });
});

test("the managed-settings merge creates a missing managed file first", () => {
  const mergeCommand = claudeMergeCommand();

  withTempDir((dir) => {
    const managed = path.join(dir, "nested", "managed.json");
    const user = path.join(dir, "user.json");
    fs.writeFileSync(user, JSON.stringify({ enabledPlugins: { "aidd-dev@aidd-framework": true } }));

    runMerge(mergeCommand, managed, user);

    const merged = JSON.parse(fs.readFileSync(managed, "utf8"));
    assert.equal(merged.enabledPlugins["aidd-dev@aidd-framework"], true);
  });
});

test("the managed-settings merge is a no-op when the user settings file is absent", () => {
  const mergeCommand = claudeMergeCommand();

  withTempDir((dir) => {
    const managed = path.join(dir, "managed.json");
    const user = path.join(dir, "user.json"); // never created
    fs.writeFileSync(managed, JSON.stringify({ unrelated: "kept" }));

    runMerge(mergeCommand, managed, user);

    const merged = JSON.parse(fs.readFileSync(managed, "utf8"));
    assert.deepEqual(merged, { unrelated: "kept" });
  });
});
