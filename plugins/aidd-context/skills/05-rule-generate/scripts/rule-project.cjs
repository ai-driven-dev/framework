"use strict";
// The project a rule writer reads and writes: safe relative paths, no symlink, every write checked before the first.
const fs = require("node:fs");
const path = require("node:path");
const { refuse } = require("./lib/cli.cjs");
const { orWhenMissing, toLf } = require("./lib/project-files.cjs");

function openProject(value) {
  const root = path.resolve(value);
  const isReal = path.isAbsolute(value) && fs.existsSync(root) && fs.statSync(root).isDirectory() && fs.realpathSync(root) === root;
  if (!isReal) refuse("--project must be an absolute real directory.");

  function resolve(relativePath) {
    const parts = relativePath.split("/");
    if (parts.some((part) => !part || part === "." || part === "..") || relativePath.includes("\\")) refuse(`Unsafe path: ${relativePath}`);
    let current = root;
    for (const part of parts) {
      current = path.join(current, part);
      if (isSymlink(current)) refuse(`Symlink in path: ${relativePath}`);
    }
    return current;
  }

  // A Windows checkout may turn every line ending into CRLF; the writer reads and writes LF.
  const readRaw = (relativePath) => orWhenMissing(() => fs.readFileSync(resolve(relativePath), "utf8"), null);
  const read = (relativePath) => {
    const text = readRaw(relativePath);
    return text === null ? null : toLf(text);
  };
  const list = (relativePath) => orWhenMissing(() => fs.readdirSync(resolve(relativePath)).sort(), []);
  return { resolve, read, readRaw, list };
}

const isSymlink = (file) => orWhenMissing(() => fs.lstatSync(file).isSymbolicLink(), false);

/** Records a file's wanted text, null to delete it, when it differs from the current one. */
function planChange(plan, relativePath, current, wanted) {
  if (current !== wanted) plan.writes.set(relativePath, { current, wanted });
}

function operationOfChange({ current, wanted }) {
  if (wanted === null) return "delete";
  return current === null ? "create" : "update";
}

function toOperations(project, writes) {
  return [...writes].map(([relativePath, change]) => ({ path: relativePath, file: project.resolve(relativePath), operation: operationOfChange(change), text: change.wanted }));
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
  try {
    if (operation.operation === "delete") {
      fs.rmSync(operation.file, { force: true });
      return;
    }
    fs.mkdirSync(path.dirname(operation.file), { recursive: true });
    fs.writeFileSync(operation.file, operation.text, { flag: operation.operation === "create" ? "wx" : "w" });
  } catch (error) {
    throw Object.assign(new Error(`${operation.operation} failed on ${operation.path}: ${error.message}`), { code: error.code });
  }
}

function applyPlan(operations, conflicts, force) {
  if (conflicts.length && !force) refuse(`Would overwrite ${conflicts.join(", ")}, which the writer did not produce; rerun with --force once approved.`);
  assertWritable(operations);
  for (const operation of operations) perform(operation);
}

module.exports = { openProject, planChange, toOperations, applyPlan };
