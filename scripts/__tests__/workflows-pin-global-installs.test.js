const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const yaml = require("js-yaml");

const root = path.resolve(__dirname, "../..");
const workflowsDir = path.join(root, ".github/workflows");

// A comment on the workflow line cannot carry the exception: a plain scalar `run:` loses its `# …` tail to the YAML parser before this suite sees the script.
const ALLOWLIST = [
  {
    file: ".github/workflows/cli-ci.yml",
    pattern: /npm install -g @anthropic-ai\/claude-code\b/,
    reason:
      "Deliberately unpinned: the identifier-join probe and the tokens end-to-end check exist to catch drift against " +
      "whatever claude-code currently ships, not a version this repo controls. Pinning " +
      "it would defeat the point of the probe.",
  },
  {
    file: ".github/workflows/cli-ci.yml",
    pattern: /npm install -g \$\{\{ matrix\.package \}\}@latest/,
    reason:
      "Deliberately unpinned: the weekly host contract replays the recorded host behaviour against the newest " +
      "claude, codex and copilot binaries, so a host that changed its word turns the run red. A pinned version " +
      "would only ever replay the recording against itself.",
  },
];

/** Comments in the YAML never reach here, `js-yaml` dropped them, so a prose mention of `npm install -g` cannot false-positive. */
function collectRunScripts(file) {
  const doc = yaml.load(fs.readFileSync(file, "utf8"));
  const scripts = [];
  for (const job of Object.values(doc.jobs ?? {})) {
    for (const step of job.steps ?? []) {
      if (typeof step.run === "string") scripts.push(step.run);
    }
  }
  return scripts;
}

/** A local tarball or path is not a registry spec: it is always pinned to whatever this run just built. */
function isUnpinnedSpec(spec) {
  if (spec.startsWith(".") || spec.startsWith("/") || spec.endsWith(".tgz")) return false;

  // "@scope/name@version" has its pin after the second "@", "name@version" after the first, and a bare name has none.
  const scoped = spec.startsWith("@");
  const rest = scoped ? spec.slice(1) : spec;
  const versionSplit = rest.indexOf("@");
  const version = versionSplit === -1 ? undefined : rest.slice(versionSplit + 1);

  return version === undefined || version === "latest";
}

/** A global install always hits the registry, so a bare name tracks it as much as `@latest` does; a bare `npx <pkg>` normally resolves a project dependency or is meant to float, so only an explicit `@latest` on an `npx` line is a violation. */
function findUnpinnedGlobalInstalls(script) {
  const findings = [];

  const npmInstallRe = /^.*\bnpm\s+i(?:nstall)?\s+(?:-g|--global)\s+.*$/gm;
  let match;
  while ((match = npmInstallRe.exec(script)) !== null) {
    const line = match[0];
    const specMatch = line.match(/(?:-g|--global)\s+(\S+)/);
    if (specMatch === undefined || specMatch === null) continue;
    if (isUnpinnedSpec(specMatch[1])) findings.push({ line, spec: specMatch[1] });
  }

  const npxRe = /^.*\bnpx\s+.*$/gm;
  while ((match = npxRe.exec(script)) !== null) {
    const line = match[0];
    if (/\S+@latest\b/.test(line)) findings.push({ line, spec: "@latest" });
  }

  return findings;
}

test("no workflow installs a global npm package unpinned (bare or @latest)", () => {
  const files = fs
    .readdirSync(workflowsDir)
    .filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"));

  const violations = [];
  for (const name of files) {
    // A Windows checkout would otherwise spell the same file with backslashes and match no allowlist entry.
    const relPath = path.posix.join(".github/workflows", name);
    const absPath = path.join(workflowsDir, name);
    const scripts = collectRunScripts(absPath);

    for (const script of scripts) {
      for (const finding of findUnpinnedGlobalInstalls(script)) {
        const allowed = ALLOWLIST.some(
          (entry) => entry.file === relPath && entry.pattern.test(finding.line)
        );
        if (!allowed) {
          violations.push(`${relPath}: ${finding.line.trim()}`);
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `unpinned global npm install(s) found (pin an exact version, or declare the ` +
      `exception in this suite's ALLOWLIST with its reason):\n${violations.join("\n")}`
  );
});

test("every allowlist entry still matches something (a stale entry hides a real regression)", () => {
  for (const entry of ALLOWLIST) {
    const absPath = path.join(root, entry.file);
    const scripts = collectRunScripts(absPath);
    const stillMatches = scripts.some((script) =>
      script.split("\n").some((line) => entry.pattern.test(line))
    );
    assert.ok(
      stillMatches,
      `allowlist entry for ${entry.file} (${entry.pattern}) no longer matches anything — remove it`
    );
  }
});
