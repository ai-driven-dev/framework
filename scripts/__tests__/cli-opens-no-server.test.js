const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");

const ROOT = path.resolve(__dirname, "../..");
const CLI_SRC_PREFIX = "cli/src/";

/** The constraint has to stay true of the code rather than of a document: a future listener must be a deliberate decision, never an accident. Narrow to server construction: outbound calls are fine. */
const FORBIDDEN_PATTERNS = [
  // No leading `.`: `createServer` imported by name and called bare is the same listener, and the dotted-only pattern missed it.
  { pattern: /\bcreateServer\s*\(/u, label: "createServer(" },
  // No constraint on the argument: `.listen(process.env.PORT)` and `.listen(PORT)` bind a server too.
  { pattern: /\.listen\s*\(/u, label: ".listen(" },
  { pattern: /from ["']node:net["']/u, label: 'import from "node:net"' },
  { pattern: /require\(["']node:net["']\)/u, label: 'require("node:net")' },
];

function trackedCliSourceFiles() {
  const listed = execFileSync("git", ["ls-files", "-z", "--", CLI_SRC_PREFIX], {
    cwd: ROOT,
    encoding: "buffer",
  });
  return listed
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .filter((rel) => rel.endsWith(".ts") && fs.existsSync(path.join(ROOT, rel)));
}

describe("nothing in cli/src opens a network listener", () => {
  it("no source file constructs or binds a server", () => {
    const files = trackedCliSourceFiles();

    // A walk that found nothing would pass this test while checking nothing at all.
    assert.ok(files.length > 300, `expected the CLI's source tree, found ${files.length} files`);

    const offenders = [];
    for (const rel of files) {
      const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
      for (const { pattern, label } of FORBIDDEN_PATTERNS) {
        if (pattern.test(text)) offenders.push(`${rel}: ${label}`);
      }
    }

    assert.deepEqual(
      offenders,
      [],
      `a source file opens or names a network listener - this codebase's one hard ` +
        `constraint is that nothing it runs does that:\n  ${offenders.join("\n  ")}`
    );
  });
});
