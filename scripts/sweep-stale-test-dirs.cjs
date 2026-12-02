// An `after`/`finally` never fires on a kill, so the directory survives; enough of those fill a disk far enough that no green run can be obtained. One implementation for the CLI's vitest globalSetup and the node:test suites.
const { readdirSync, rmSync, statSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

// The prefixes the suites actually use, never a wildcard: `os.tmpdir()` is shared with the rest of the machine.
const PREFIXES = [
  "aidd-",
  "marketplace-registry-",
  "mkt-list-",
  "trust-store-",
];

// Only what a concurrent run cannot still be inside: deleting a directory another process is writing into would trade a disk leak for a flake.
const STALE_AFTER_MS = 60 * 60 * 1000;

function sweepStaleTestDirs(now = Date.now()) {
  const root = tmpdir();
  let removed = 0;
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (!PREFIXES.some((prefix) => entry.name.startsWith(prefix))) continue;
    const full = join(root, entry.name);
    try {
      if (now - statSync(full).mtimeMs < STALE_AFTER_MS) continue;
      rmSync(full, { recursive: true, force: true });
      removed += 1;
    } catch {
      // Never fail a run over housekeeping: this improves the next run, it does not gate this one.
    }
  }
  return removed;
}

module.exports = { sweepStaleTestDirs, PREFIXES, STALE_AFTER_MS };
