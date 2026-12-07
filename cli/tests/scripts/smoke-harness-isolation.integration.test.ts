import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const harness = readFileSync(
  fileURLToPath(new URL("../../scripts/smoke-tools.sh", import.meta.url)),
  "utf8"
);

/** Three tools activate plugins through their own CLI, which writes into the user's home. */
describe("the smoke harness never runs against the real user home", () => {
  it("gives every case a home under its own temporary root", () => {
    expect(harness).toMatch(/export HOME="\$TMPROOT\/[^"]+"/u);
  });

  // `HOME` does not isolate Codex: it reads `CODEX_HOME`, else the real `~/.codex`.
  it("gives Codex its own home too, which HOME alone does not move", () => {
    expect(harness).toMatch(/export CODEX_HOME="\$TMPROOT\/[^"]+"/u);
  });

  // `find` order is unsorted and varies by filesystem: `head -1` runs another case per machine.
  it("picks the file a case damages in a fixed order, never whatever find returns first", () => {
    const unsorted = [...harness.matchAll(/find [^\n|]*\|[ \t]*head\b/gu)].map((m) => m[0]);

    expect(unsorted).toEqual([]);

    // Order comes from `tracked_file`'s `.sort()`; removing it would fall back to manifest order.
    expect(harness).toMatch(/relativePath\)\)\.sort\(\)/u);

    // Two manifest readers are two sources of truth: `tracked_file` must be the only one.
    expect(harness.match(/manifest\.json/gu)?.length ?? 0).toBe(1);
  });

  // `gh` reads the real home: export the sandbox after that line and before the first case.
  it("resolves the token before moving home, and moves it before the first case", () => {
    const token = harness.indexOf("gh auth token");
    const home = harness.search(/export HOME="\$TMPROOT/u);
    const firstCase = harness.indexOf("section ");

    expect(token).toBeGreaterThan(-1);
    expect(home).toBeGreaterThan(token);
    expect(home).toBeLessThan(firstCase);
  });
});

/** A `restore --force` returning 0 having restored nothing: an exit code alone is no repair. */
describe("a smoke case that damages a file checks the damage was undone", () => {
  it("marks the drift it writes, so the check can name what it is looking for", () => {
    expect(harness).toContain("SMOKE_DRIFT");
  });

  it("looks for that mark again after every run that follows a planted drift", () => {
    // Pairing to the run after the planting survives the verb being renamed.
    const lines = harness.split("\n");
    const planted = lines
      .map((line, index) => (/"\$DRIFT_MARK" >> /u.test(line) ? index : -1))
      .filter((index) => index >= 0);
    const runsAfterPlanting = planted.map((index) => {
      const next = lines.slice(index + 1).find((line) => /^\s*run "/u.test(line));
      return /run "([^"]+)"/u.exec(next ?? "")?.[1];
    });
    const checks = [...harness.matchAll(/repaired "([^"]+)"/gu)].map((match) => match[1]);

    expect(runsAfterPlanting.length).toBeGreaterThan(0);
    expect(checks.sort()).toEqual([...runsAfterPlanting].sort());
  });
});
