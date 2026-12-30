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
 * The cache root as the shell must spell it. `"{home}/a/b"` is `$HOME/a/b`. `{ ...BASE, relative }`
 * is `$BASE/<relative>`, and the script derives BASE once from the same `env` and `fallback`.
 */
function pluginCacheDir(profileFile) {
  const text = fs.readFileSync(path.join(ROOT, "cli/src/composition/tool-profiles", profileFile), "utf8");
  const literal = text.match(/pluginCacheDir:\s*"\{home\}\/([^"]+)"/u);
  if (literal) return { root: `$HOME/${literal[1]}`, homeLiteral: `$HOME/${literal[1]}` };
  const spread = text.match(/pluginCacheDir:\s*\{\s*\.\.\.(\w+),\s*relative:\s*"([^"]+)"/u);
  assert.ok(
    spread,
    `${profileFile} no longer declares pluginCacheDir the way this guard expects`
  );
  const [, variable, relative] = spread;
  const base = text.match(
    new RegExp(
      `const ${variable}\\s*=\\s*\\{\\s*(?:env:\\s*"(\\w+)",\\s*)?fallback:\\s*"\\{home\\}/([^"]+)"`,
      "u"
    )
  );
  assert.ok(
    base,
    `${profileFile} no longer declares ${variable}'s fallback the way this guard expects`
  );
  const [, env, fallback] = base;
  const homeLiteral = `$HOME/${fallback}`;
  return {
    root: `$${variable}/${relative}`,
    homeLiteral,
    stateDir: { variable, value: env ? `\${${env}:-${homeLiteral}}` : homeLiteral },
  };
}

function smokeRealScript() {
  return fs.readFileSync(path.join(ROOT, "cli/scripts/smoke-real.sh"), "utf8");
}

/** The one value a variable is assigned, on its own line. */
function derivedValue(script, variable) {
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

const PROFILES = [
  ["CLAUDE_PLUGIN_CACHE", "claude.ts"],
  ["CODEX_PLUGIN_CACHE", "codex.ts"],
];

describe("smoke-real.sh derives each cache root once, as its profile declares it", () => {
  for (const [variable, profile] of PROFILES) {
    it(`${variable} matches ${profile}'s own pluginCacheDir`, () => {
      const script = smokeRealScript();
      const declared = pluginCacheDir(profile);
      assert.equal(derivedValue(script, variable), declared.root);
      if (declared.stateDir) {
        assert.equal(derivedValue(script, declared.stateDir.variable), declared.stateDir.value);
      }
      assert.ok(
        cacheRootReferences(script, variable).length > 0,
        `smoke-real.sh derives ${variable} but never uses it`
      );
    });
  }

  it("names no host's home-relative root outside its single definition", () => {
    const script = smokeRealScript();
    const declared = PROFILES.map(([variable, profile]) => ({ variable, ...pluginCacheDir(profile) }));
    const defined = declared.flatMap((d) => (d.stateDir ? [d.variable, d.stateDir.variable] : [d.variable]));
    const definition = new RegExp(`^(${defined.join("|")})="`, "u");
    for (const { homeLiteral } of declared) {
      const uses = ["/", '"', "}"].map((end) => `${homeLiteral}${end}`);
      const literalUses = script
        .split("\n")
        .filter((line) => uses.some((use) => line.includes(use)) && !definition.test(line));
      assert.deepEqual(
        literalUses,
        [],
        `smoke-real.sh repeats '${homeLiteral}' outside its single definition: one edit there would leave these behind`
      );
    }
  });
});
