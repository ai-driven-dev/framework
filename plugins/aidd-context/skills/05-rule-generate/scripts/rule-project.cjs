"use strict";
// The project a rule writer reads and writes: safe relative paths, no symlink, every write checked before the first.
const fs = require("node:fs");
const path = require("node:path");
const { refuse } = require("./lib/cli.cjs");
const { orWhenMissing, realProject, assertNoSymlink, readOrNull } = require("./lib/project-files.cjs");
const { operationOf } = require("./lib/file-changes.cjs");

function openProject(value) {
  const root = realProject(value);

  function resolve(relativePath) {
    const parts = relativePath.split("/");
    if (parts.some((part) => !part || part === "." || part === "..") || relativePath.includes("\\")) refuse(`Unsafe path: ${relativePath}`);
    assertNoSymlink(root, relativePath);
    return path.join(root, relativePath);
  }

  const read = (relativePath) => readOrNull(resolve(relativePath));
  // A config keeps its own line endings, since the writer inserts into it.
  const readRaw = (relativePath) => orWhenMissing(() => fs.readFileSync(resolve(relativePath), "utf8"), null);
  const list = (relativePath) => orWhenMissing(() => fs.readdirSync(resolve(relativePath)).sort(), []);
  return { resolve, read, readRaw, list };
}

/** Records a file's wanted text, null to delete it, when it differs from the current one. */
function planChange(plan, relativePath, current, wanted) {
  if (current !== wanted) plan.writes.set(relativePath, { current, wanted });
}

function toOperations(project, writes) {
  return [...writes].map(([relativePath, { current, wanted }]) => ({ path: relativePath, file: project.resolve(relativePath), operation: operationOf(current, wanted), text: wanted }));
}

function nearestExisting(file) {
  let candidate = file;
  while (!fs.existsSync(candidate)) candidate = path.dirname(candidate);
  return candidate;
}

// Only the parent directory must be writable; a delete needs its own parent, a write the nearest one that exists.
function assertParentWritable(operation) {
  const parent = path.dirname(operation.file);
  const directory = operation.operation === "delete" ? parent : nearestExisting(parent);
  if (!fs.statSync(directory).isDirectory()) throw Object.assign(new Error(`${directory} is not a directory`), { code: "ENOTDIR" });
  fs.accessSync(directory, fs.constants.W_OK);
}

// Every path is checked before the first write, so a blocked one fails with nothing written.
function assertWritable(operations) {
  const blocked = [];
  for (const operation of operations) {
    try {
      assertParentWritable(operation);
      if (operation.operation === "update") fs.accessSync(operation.file, fs.constants.W_OK);
    } catch (error) {
      blocked.push({ path: operation.path, code: error.code });
    }
  }
  if (!blocked.length) return;
  const list = blocked.map((entry) => `${entry.path} (${entry.code})`).join(", ");
  throw Object.assign(new Error(`Not writable, nothing written: ${list}.`), { code: blocked[0].code });
}

function perform(operation) {
  if (operation.operation === "delete") {
    fs.rmSync(operation.file, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(operation.file), { recursive: true });
  fs.writeFileSync(operation.file, operation.text, { flag: operation.operation === "create" ? "wx" : "w" });
}

function applyPlan(operations, conflicts, force) {
  if (conflicts.length && !force) refuse(`Would overwrite ${conflicts.join(", ")}, which the writer did not produce; rerun with --force once approved.`);
  assertWritable(operations);
  for (const operation of operations) perform(operation);
}

module.exports = { openProject, planChange, toOperations, applyPlan };
