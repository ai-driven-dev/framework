#!/usr/bin/env node
// Vitest picks the specs importing a change; plugin specs reach theirs by path, so text is read.

// A spec naming nothing recognisable always runs: silence is not evidence.
// `--specs-only [file...]` runs only the specs, over the given files instead of the diff: the
// pre-commit hook passes its staged files, or every file under --all-files.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli");
const PLUGIN_SUITE_DIR = "scripts/__tests__";

const ARGS = process.argv.slice(2);
const SPECS_ONLY = ARGS[0] === "--specs-only";
const GIVEN_FILES = SPECS_ONLY ? ARGS.slice(1) : [];

function changedFiles() {
  if (SPECS_ONLY && GIVEN_FILES.length > 0) return GIVEN_FILES;
  const git = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
  const tracked = git(["diff", "--name-only", "HEAD"]);
  const untracked = git(["ls-files", "--others", "--exclude-standard"]);
  return `${tracked}\n${untracked}`
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && existsSync(join(ROOT, line)));
}

function run(command, args, cwd) {
  process.stdout.write(`\n$ ${command} ${args.join(" ")}\n`);
  execFileSync(command, args, { cwd, stdio: "inherit" });
}

const changed = changedFiles();
if (changed.length === 0) {
  process.stdout.write("Nothing changed since HEAD.\n");
  process.exit(0);
}

/** Down to two segments: one segment is a whole tree, which would name every spec. */
function ancestorsOf(file) {
  const parts = file.split("/");
  if (parts.length === 1) return [file];
  return parts.map((_, index) => parts.slice(0, index + 1).join("/")).slice(1);
}

/** A spec is its own dependency, so editing one runs it. */
function pluginSpecsReaching(files) {
  const specs = readdirSync(join(ROOT, PLUGIN_SUITE_DIR), { recursive: true })
    .filter((n) => n.endsWith(".test.js"))
    .map((n) => n.split(sep).join("/"));
  return specs.filter((spec) => {
    const path = `${PLUGIN_SUITE_DIR}/${spec}`;
    if (files.includes(path)) return true;
    const text = readFileSync(join(ROOT, path), "utf8");
    // An ancestor counts as naming the file: the exact path would miss a spec walking a folder.
    if (files.some((file) => ancestorsOf(file).some((part) => text.includes(part)))) return true;
    return !/(plugins|scripts)\//u.test(text);
  });
}

const cliFiles = changed
  .filter((file) => file.startsWith("cli/") && /\.(ts|js|json)$/u.test(file))
  .map((file) => file.slice("cli/".length));
// Every changed file counts: a spec also reads workflows, lefthook.yml and the CLI's sources.
const pluginSpecs = pluginSpecsReaching(changed);

try {
  if (!SPECS_ONLY && cliFiles.length > 0) run("npx", ["vitest", "related", "--run", ...cliFiles], CLI);
  if (pluginSpecs.length > 0) {
    // One process for all of them, so node runs the specs in parallel.
    // Wrapped like lefthook and CI: specs run `git init`, which can land in this repo's hooks.
    run(
      "node",
      [
        "scripts/check-tests-leave-git-alone.js",
        "--",
        "node",
        "--test",
        ...pluginSpecs.map((spec) => `${PLUGIN_SUITE_DIR}/${spec}`),
      ],
      ROOT
    );
  }
} catch {
  process.exit(1);
}

if (pluginSpecs.length === 0) {
  process.stdout.write("No change reaches a test.\n");
}
