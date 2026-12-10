"use strict";
// Source: scripts/writer-kit/file-changes.cjs. Each skills/*/scripts/lib/file-changes.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// A writer plans every file change first and applies them only once the whole plan holds.
// A change is `{ path, operation, content }`: operation create, update, unchanged or delete; content null to delete.
const fs = require("node:fs");
const path = require("node:path");
const { refuse } = require("./cli.cjs");
const { assertNoSymlink, readOrNull } = require("./project-files.cjs");

/** What writing `content` does to a file whose current text is `current`, null when absent. */
function operationOf(current, content) {
  if (content === null) return "delete";
  if (current === null) return "create";
  return current === content ? "unchanged" : "update";
}

/** Writing `content` at `relative`: its path, its content and what writing it does. */
function planFile(project, relative, content) {
  assertNoSymlink(project, relative);
  return { path: relative, content, operation: operationOf(readOrNull(path.join(project, relative)), content) };
}

/** One file per tool: where `pathOf(tool)` puts it, `render(tool)` as its content. */
const planHostFiles = (project, tools, { pathOf, render }) => tools.map((tool) => ({ tool, ...planFile(project, pathOf(tool), render(tool)) }));

/** Writes and deletes the planned changes; an update needs `force`, since it overwrites a file. */
function applyChanges(project, changes, force) {
  const changed = changes.filter((change) => change.operation !== "unchanged");
  const overwritten = changed.filter((change) => change.operation === "update").map((change) => change.path);
  if (overwritten.length && !force) refuse(`Would overwrite ${overwritten.join(", ")}; rerun with --force once approved.`);
  const written = changed.filter((change) => change.content !== null);
  // Every directory first, so a path that cannot exist fails before any file is written.
  for (const change of written) fs.mkdirSync(path.dirname(path.join(project, change.path)), { recursive: true });
  for (const change of written) fs.writeFileSync(path.join(project, change.path), change.content);
  for (const change of changed.filter((item) => item.content === null)) fs.unlinkSync(path.join(project, change.path));
}

module.exports = { operationOf, planFile, planHostFiles, applyChanges };
