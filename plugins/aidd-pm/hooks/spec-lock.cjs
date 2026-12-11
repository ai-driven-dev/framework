"use strict";
// Refuses, before a tool, a write to a spec whose file declares `status: locked`.

// Only the person who approves a spec unlocks it, by hand.

// A shell command passes: refusing it refuses reading; every rewrite observed used a file tool.

// Reads the disk file, never the content written; inert without that moment; Node built-ins only.
const fs = require("node:fs");
const path = require("node:path");
const host = require("./lib/host.cjs");

const SPEC = /(?:^|\/)aidd_docs\/tasks\/.+\/spec\.md$/u;
const LOCKED = /^status:\s*(["']?)locked\1\s*$/u;

/** Whether `file` is a spec whose front matter holds `status: locked`. */
function locked(file) {
  if (!SPEC.test(file.split(path.sep).join("/"))) return false;
  let lines;
  try {
    lines = fs.readFileSync(file, "utf8").split(/\r?\n/u);
  } catch {
    return false;
  }
  if (lines[0] !== "---") return false;
  for (const line of lines.slice(1)) {
    if (line === "---") return false;
    if (LOCKED.test(line)) return true;
  }
  return false;
}

/** Refuses a write to the first locked spec the tool is about to write; refusing is inert at any other event. */
function guard(event) {
  const file = event.files.map((f) => f.path).find(locked);
  if (file === undefined) return undefined;
  const shown = path.relative(event.cwd, file).split(path.sep).join("/");
  return { kind: "refuse", text: [{ case: "locked", values: { file: shown } }] };
}

host.run(guard, () => require("./spec-lock.messages.json"));
