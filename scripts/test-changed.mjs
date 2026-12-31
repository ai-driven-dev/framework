#!/usr/bin/env node
// Vitest picks the specs importing a change; plugin specs reach theirs by path, so text is read.

// Only the specs naming a changed file, or a folder they reach it from, run here: CI runs them all.
// `--specs-only` runs only the specs, and runs all of them when nothing changed since HEAD: that is
// CI's whole-tree check. It takes no file list: lefthook splits `{staged_files}` into chunks under
// --all-files, and each chunk would replay the whole suite.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli");
const PLUGIN_SUITE_DIR = "scripts/__tests__";

const ARGS = process.argv.slice(2);
const SPECS_ONLY = ARGS[0] === "--specs-only";

function changedFiles() {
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
if (changed.length === 0 && !SPECS_ONLY) {
  process.stdout.write("Nothing changed since HEAD.\n");
  process.exit(0);
}

function allSpecs() {
  return readdirSync(join(ROOT, PLUGIN_SUITE_DIR), { recursive: true })
    .filter((n) => n.endsWith(".test.js"))
    .map((n) => n.split(sep).join("/"));
}

/** What a spec writes in its text when it covers `file`. */
function namesOf(file) {
  const parts = file.split("/");
  // A bare root document name is mostly a fixture a spec writes itself.
  if (parts.length === 1) return file.endsWith(".md") ? [] : [file];
  // A changed spec covers itself only: its folder is named by nearly every other spec.
  if (file.startsWith(`${PLUGIN_SUITE_DIR}/`) && file.endsWith(".test.js")) return [];
  if (parts[0] === "plugins") {
    // A skill, or a plugin's hooks or agents, is what a spec reaches into.
    const reached = parts.slice(0, parts[2] === "skills" ? 4 : 3).join("/");
    // Closed by a quote, the plugin or its skills folder is a base the spec joins the rest onto.
    const bases = [parts.slice(0, 2), parts.slice(0, 3)].map((base) => base.join("/"));
    return [file, reached, ...bases.flatMap((base) => [`${base}"`, `${base}'`, `${base}\``])];
  }
  const folder = parts.slice(0, -1).join("/");
  const names = [file];
  if (parts.length > 2 && folder !== PLUGIN_SUITE_DIR) names.push(folder);
  // A spec reaches a script beside it by a relative path.
  if (parts[0] === "scripts") names.push(`/${parts.at(-1)}`);
  return names;
}

/** The spec and the helpers of the suite it requires, directly or not, each with its text. */
function sourcesOf(spec) {
  const texts = new Map();
  const queue = [spec];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (texts.has(file)) continue;
    const text = readFileSync(join(ROOT, file), "utf8");
    texts.set(file, text);
    for (const [, required] of text.matchAll(/(?:require\(|from |import\()\s*["'](\.[^"']+)["']/gu)) {
      const target = posix.join(posix.dirname(file), required);
      const helper = [target, `${target}.js`, `${target}.cjs`].find(
        (path) => path.startsWith(`${PLUGIN_SUITE_DIR}/`) && /\.[cm]?js$/u.test(path) && existsSync(join(ROOT, path))
      );
      if (helper !== undefined) queue.push(helper);
    }
  }
  return texts;
}

/** A spec, or a helper it requires, is its own dependency: editing one runs the spec. */
function pluginSpecsReaching(files) {
  const names = files.flatMap(namesOf);
  return allSpecs().filter((spec) => {
    const sources = sourcesOf(`${PLUGIN_SUITE_DIR}/${spec}`);
    if (files.some((file) => sources.has(file))) return true;
    return [...sources.values()].some((text) => names.some((name) => text.includes(name)));
  });
}

const cliFiles = changed
  .filter((file) => file.startsWith("cli/") && /\.(ts|js|json)$/u.test(file))
  .map((file) => file.slice("cli/".length));
// Every changed file is looked up: a spec also reads workflows, lefthook.yml and the CLI's sources.
const pluginSpecs = changed.length === 0 ? allSpecs() : pluginSpecsReaching(changed);

const ranVitest = !SPECS_ONLY && cliFiles.length > 0;

try {
  if (ranVitest) run("npx", ["vitest", "related", "--run", ...cliFiles], CLI);
  if (pluginSpecs.length > 0) {
    // One runner for all of them: specs run in parallel, and a hung one is killed and named.
    // Wrapped like lefthook and CI: specs run `git init`, which can land in this repo's hooks.
    run(
      "node",
      [
        "scripts/check-tests-leave-git-alone.js",
        "--",
        "node",
        "scripts/run-specs.js",
        ...pluginSpecs.map((spec) => `${PLUGIN_SUITE_DIR}/${spec}`),
      ],
      ROOT
    );
  }
} catch {
  process.exit(1);
}

if (!ranVitest && pluginSpecs.length === 0) {
  process.stdout.write("No change reaches a test.\n");
}
