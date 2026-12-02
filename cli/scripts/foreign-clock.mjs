import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

/** A path prefix: a filter that names no file selects nothing and the guard would pass over zero tests. */
export const TELEMETRY_TESTS = [
  "tests/contexts/telemetry/",
  "tests/presentation/controllers/telemetry/",
  "tests/presentation/presenters/telemetry/",
  "tests/e2e/telemetry",
];

export function unmatchedTestFilters(root, filters) {
  const files = readdirSync(join(root, "tests"), { recursive: true })
    .map((file) => `tests/${file}`.replaceAll("\\", "/"))
    .filter((file) => file.endsWith(".test.ts"));
  return filters.filter((filter) => !files.some((file) => file.startsWith(filter)));
}

/* A locale ICU has no data for formats as English whatever its name, so foreign means writing the instant and number otherwise. */
const PROBE = `
const at = new Date("2026-10-01T12:00:00Z");
const n = 1234567.5;
process.stdout.write(JSON.stringify({
  offset: at.getTimezoneOffset(),
  local: [n.toLocaleString(), at.toLocaleDateString()],
  english: [n.toLocaleString("en-US"), at.toLocaleDateString("en-US")],
}));`;

export function foreignClockProblem(env) {
  const probe = spawnSync(process.execPath, ["-e", PROBE], { env, encoding: "utf8" });
  if (probe.status !== 0) return `the probe failed: ${probe.stderr.trim()}`;
  const { offset, local, english } = JSON.parse(probe.stdout);
  if (offset === 0) return "a child Node runs in UTC";
  const same = local.filter((text, n) => text === english[n]);
  if (same.length > 0) return `a child Node formats as English: ${same.join(", ")}`;
  return null;
}
