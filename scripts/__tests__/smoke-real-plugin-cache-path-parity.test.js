const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");

const ROOT = path.resolve(__dirname, "../..");

/** `smoke-real.sh` cannot read `pluginCacheDir`: its bash literals, unpinned, could drift. */

function pluginCacheDirSegments(profileFile) {
  const text = fs.readFileSync(path.join(ROOT, "cli/src/composition/tool-profiles", profileFile), "utf8");
  const literal = text.match(/pluginCacheDir:\s*"\{home\}\/([^"]+)"/u);
  if (literal) return literal[1];
  const spread = text.match(/pluginCacheDir:\s*\{\s*\.\.\.(\w+),\s*relative:\s*"([^"]+)"/u);
  assert.ok(
    spread,
    `${profileFile} no longer declares pluginCacheDir the way this guard expects`
  );
  const base = text.match(new RegExp(`const ${spread[1]}\\s*=\\s*\\{[^}]*fallback:\\s*"\\{home\\}/([^"]+)"`, "u"));
  assert.ok(base, `${profileFile} no longer declares ${spread[1]}'s fallback the way this guard expects`);
  return `${base[1]}/${spread[2]}`;
}

function smokeRealScript() {
  return fs.readFileSync(path.join(ROOT, "cli/scripts/smoke-real.sh"), "utf8");
}

describe("smoke-real.sh names the same cache path each profile declares", () => {
  it("claude's literal path matches claude.ts's own pluginCacheDir", () => {
    const expected = pluginCacheDirSegments("claude.ts");
    assert.equal(expected, ".claude/plugins/cache");
    assert.ok(
      smokeRealScript().includes(expected),
      `smoke-real.sh does not contain the literal path segment '${expected}' claude.ts declares`
    );
  });

  it("codex's literal path matches codex.ts's own pluginCacheDir", () => {
    const expected = pluginCacheDirSegments("codex.ts");
    assert.equal(expected, ".codex/plugins/cache");
    assert.ok(
      smokeRealScript().includes(expected),
      `smoke-real.sh does not contain the literal path segment '${expected}' codex.ts declares`
    );
  });
});
