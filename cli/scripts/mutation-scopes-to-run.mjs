#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** A dependency, the workflow or a test kit file is not one: it moves only the scopes whose source it modifies. */
export const HARNESS = [
  "cli/mutation-scopes.json",
  "cli/stryker.conf.json",
  "cli/vitest.mutation.config.ts",
];

/** Only a scope that declares a floor can fail a run, so only it is run per change. */
const blocks = (scope) => scope.break !== undefined;

/** Globs are relative to `cli/`, changed files to the repository root. */
function covers(glob, file) {
  const wild = glob.indexOf("/**");
  return wild === -1 ? file === `cli/${glob}` : file.startsWith(`cli/${glob.slice(0, wild)}/`);
}

/** A deleted or weakened test lowers the kill rate, and only mutation sees it. */
export function scopesToRun(changed, scopes, { all = false } = {}) {
  const everything = all || changed.some((file) => HARNESS.includes(file));
  return Object.entries(scopes)
    .filter(([, scope]) => {
      if (everything) return [scope.mutate].flat().some((glob) => !glob.startsWith("!"));
      if (!blocks(scope)) return false;
      const globs = [
        ...[scope.mutate].flat().filter((glob) => !glob.startsWith("!")),
        ...(scope.tests ?? []),
      ];
      return globs.some((glob) => changed.some((file) => covers(glob, file)));
    })
    .map(([name]) => name);
}

export function legsOf(names, scopes) {
  return names.flatMap((scope) => {
    const of = scopes[scope].shards ?? 1;
    const blocking = blocks(scopes[scope]);
    return Array.from({ length: of }, (_, i) => ({ scope, shard: i + 1, of, blocking }));
  });
}

export function shardedOf(names, scopes) {
  return names
    .filter((scope) => (scopes[scope].shards ?? 1) > 1)
    .map((scope) => ({ scope, blocking: blocks(scopes[scope]) }));
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const scopes = JSON.parse(readFileSync(join(CLI_ROOT, "mutation-scopes.json"), "utf8")).scopes;
  // The changed files arrive on stdin: a pull request's list outgrows one environment variable.
  const changed = readFileSync(0, "utf8").split("\n").filter(Boolean);
  const names = scopesToRun(changed, scopes, { all: process.env.ALL === "true" });
  const output =
    process.env.OUTPUT === "sharded" ? shardedOf(names, scopes) : legsOf(names, scopes);
  process.stdout.write(JSON.stringify(output));
}
