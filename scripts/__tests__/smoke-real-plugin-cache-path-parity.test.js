const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");

const ROOT = path.resolve(__dirname, "../..");

/**
 * `smoke-real.sh` cannot read `pluginCacheDir`: it derives each cache root once, in a variable.
 * A literal repeated per use would let one edit leave the rest on the old root.
 */

/**
 * The cache root as the shell must spell it, and its path under home: `"{home}/a/b"` is
 * `$HOME/a/b`; `{ ...BASE, relative: "a/b" }` reads BASE's `fallback: "{home}/x"` and, when BASE
 * names an `env`, defers to that variable as the CLI does.
 */
function pluginCacheDir(profileFile) {
  const text = fs.readFileSync(path.join(ROOT, "cli/src/composition/tool-profiles", profileFile), "utf8");
  const literal = text.match(/pluginCacheDir:\s*"\{home\}\/([^"]+)"/u);
  if (literal) return { root: `$HOME/${literal[1]}`, segment: literal[1] };
  const spread = text.match(/pluginCacheDir:\s*\{\s*\.\.\.(\w+),\s*relative:\s*"([^"]+)"/u);
  assert.ok(
    spread,
    `${profileFile} no longer declares pluginCacheDir the way this guard expects`
  );
  const base = text.match(
    new RegExp(
      `const ${spread[1]}\\s*=\\s*\\{\\s*(?:env:\\s*"(\\w+)",\\s*)?fallback:\\s*"\\{home\\}/([^"]+)"`,
      "u"
    )
  );
  assert.ok(
    base,
    `${profileFile} no longer declares ${spread[1]}'s fallback the way this guard expects`
  );
  const [, env, fallback] = base;
  const home = env ? `\${${env}:-$HOME/${fallback}}` : `$HOME/${fallback}`;
  return { root: `${home}/${spread[2]}`, segment: `${fallback}/${spread[2]}` };
}

function smokeRealScript() {
  return fs.readFileSync(path.join(ROOT, "cli/scripts/smoke-real.sh"), "utf8");
}

/** The one value a cache variable is assigned, on its own line. */
function deriveCacheRoot(script, variable) {
  const assignments = script
    .split("\n")
    .filter((line) => new RegExp(`^${variable}="`, "u").test(line));
  assert.equal(
    assignments.length,
    1,
    `smoke-real.sh must derive ${variable} once, not ${assignments.length} time(s)`
  );
  return assignments[0].slice(variable.length + 2, -1);
}

/** The root segment each cache directory reference uses, in the order they appear. */
function cacheRootReferences(script, variable) {
  return [...script.matchAll(new RegExp(`\\$${variable}(?:/[^"\\s]*)?`, "gu"))].map((match) =>
    match[0].slice(variable.length + 1)
  );
}

describe("smoke-real.sh derives each cache root once, as its profile declares it", () => {
  for (const [variable, profile] of [
    ["CLAUDE_PLUGIN_CACHE", "claude.ts"],
    ["CODEX_PLUGIN_CACHE", "codex.ts"],
  ]) {
    it(`${variable} matches ${profile}'s own pluginCacheDir`, () => {
      const script = smokeRealScript();
      assert.equal(deriveCacheRoot(script, variable), pluginCacheDir(profile).root);
      assert.ok(
        cacheRootReferences(script, variable).length > 0,
        `smoke-real.sh derives ${variable} but never uses it`
      );
    });
  }

  it("names no host cache root outside those two definitions", () => {
    const script = smokeRealScript();
    for (const { segment } of [pluginCacheDir("claude.ts"), pluginCacheDir("codex.ts")]) {
      const literalUses = script
        .split("\n")
        .filter((line) => line.includes(segment) && !/^(CLAUDE|CODEX)_PLUGIN_CACHE="/u.test(line));
      assert.deepEqual(
        literalUses,
        [],
        `smoke-real.sh repeats '${segment}' outside its single definition: one edit there would leave these behind`
      );
    }
  });
});
