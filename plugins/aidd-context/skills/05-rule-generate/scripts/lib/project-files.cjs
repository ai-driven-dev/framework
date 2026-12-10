"use strict";
// Source: scripts/writer-kit/project-files.cjs. Each skills/*/scripts/lib/project-files.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// How a writer reads the project it writes into: a real directory, no symlink on the way to a target,
// LF text whatever the checkout, and a missing file as a plain absence rather than an error.
const fs = require("node:fs");
const path = require("node:path");
const { refuse } = require("./cli.cjs");

const MISSING = ["ENOENT", "ENOTDIR"];
// `--input -` reads the request from stdin, so the model writes no temporary file.
const FROM_STDIN = "-";
const STDIN = 0;
const CRLF = /\r\n/g;

const isMissing = (error) => MISSING.includes(error.code);

/** Runs `action`, or returns `fallback` when the path it reads does not exist. */
function orWhenMissing(action, fallback) {
  try {
    return action();
  } catch (error) {
    if (isMissing(error)) return fallback;
    throw error;
  }
}

/** The project root, which must be an absolute path that is its own real path. */
function realProject(value) {
  const isReal = path.isAbsolute(value) && fs.existsSync(value) && fs.statSync(value).isDirectory() && fs.realpathSync(value) === path.resolve(value);
  if (!isReal) refuse("--project must be an absolute real directory.");
  return path.resolve(value);
}

// No symlink from the project to a target, the target included: a link would write outside it.
function assertNoSymlink(project, relative) {
  let current = project;
  for (const part of relative.split("/")) {
    current = path.join(current, part);
    const stat = orWhenMissing(() => fs.lstatSync(current), null);
    if (stat === null) return;
    if (stat.isSymbolicLink()) refuse(`Symlink on the way to ${relative}.`);
  }
}

// A Windows checkout may turn every line ending into CRLF; the writer reads and writes LF.
const toLf = (text) => text.replace(CRLF, "\n");

/** The file's text with LF line endings, or null when it does not exist. */
const readOrNull = (file) => orWhenMissing(() => toLf(fs.readFileSync(file, "utf8")), null);

/** The parsed JSON request a writer works from, read from `file` or from stdin. */
function readJsonInput(file) {
  try {
    return JSON.parse(fs.readFileSync(file === FROM_STDIN ? STDIN : file, "utf8"));
  } catch (error) {
    return refuse(`Input must be readable JSON: ${error.message}`);
  }
}

module.exports = { FROM_STDIN, orWhenMissing, realProject, assertNoSymlink, readOrNull, readJsonInput };
