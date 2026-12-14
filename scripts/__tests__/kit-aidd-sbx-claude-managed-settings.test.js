const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const root = path.resolve(__dirname, "../..");
const specPath = path.join(root, "kits/aidd-sbx-claude/spec.yaml");
const stampPath = path.join(root, "kits/aidd-sbx-claude/stamp.sh");

function loadSpec() {
  return yaml.load(fs.readFileSync(specPath, "utf8"));
}

/** Runs the merge command verbatim, pointed at fixture paths instead of its hardcoded
 * `/etc/claude-code/managed-settings.json` and `~agent/.claude/settings.json`. */
function runMerge(mergeCommand, managed, user) {
  const script = mergeCommand
    .replaceAll("/etc/claude-code/managed-settings.json", managed)
    .replaceAll("~agent/.claude/settings.json", user);
  execFileSync("sh", ["-c", script], { stdio: "pipe" });
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-kit-managed-settings-"));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("the install goes through the aidd CLI at the stamped release, with no hardcoded plugin list", () => {
  const spec = loadSpec();
  const command = spec.setup.install[0].command.replace(/\\\n\s*/g, "");

  assert.match(command, /setup --global --source remote --ide claude --plugins recommended/);
  assert.match(command, /--release "v@RELEASE@"/);
  assert.match(command, /@ai-driven-dev\/cli@@CLI@/);
  assert.doesNotMatch(command, /claude plugin install|for plugin in/);
  assert.ok(spec.permissions.network.allow.includes("registry.npmjs.org"), "npx fetches the CLI from npm");
});

test("stamp.sh replaces every placeholder with the release and the CLI version", () => {
  withTempDir((dir) => {
    const out = path.join(dir, "kit");
    execFileSync("sh", [stampPath, "1.2.3", "4.5.6", out], { stdio: "pipe" });
    const stamped = fs.readFileSync(path.join(out, "spec.yaml"), "utf8");

    assert.doesNotMatch(stamped, /@RELEASE@|@CLI@/);
    assert.equal(yaml.load(stamped).version, "1.2.3");
    assert.match(stamped, /--release "v1\.2\.3"/);
    assert.match(stamped, /@ai-driven-dev\/cli@4\.5\.6/);
  });
});

test("the managed-settings merge adds the marketplace and plugins, keeping unrelated keys", () => {
  const spec = loadSpec();
  const mergeCommand = spec.setup.install[1].command;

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
  const spec = loadSpec();
  const mergeCommand = spec.setup.install[1].command;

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
  const spec = loadSpec();
  const mergeCommand = spec.setup.install[1].command;

  withTempDir((dir) => {
    const managed = path.join(dir, "managed.json");
    const user = path.join(dir, "user.json"); // never created
    fs.writeFileSync(managed, JSON.stringify({ unrelated: "kept" }));

    runMerge(mergeCommand, managed, user);

    const merged = JSON.parse(fs.readFileSync(managed, "utf8"));
    assert.deepEqual(merged, { unrelated: "kept" });
  });
});
