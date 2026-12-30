"use strict";
// The project's own requirements only; types and shapes are the official schemas'.
const fs = require("node:fs");
const path = require("node:path");
const { trackedFiles } = require("./no-local-paths.cjs");

// Synthetic mock trees, never the repository's own JSON.
const EXCLUDED = ["cli/tests/fixtures/"];

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const blank = (value) => typeof value !== "string" || value.trim() === "";

function kindOf(file) {
  if (file.endsWith(".claude-plugin/marketplace.json")) return "marketplace";
  return null;
}

/** Problems of one parsed file, as messages. */
function problemsOf(root, file, data) {
  const out = [];
  const fail = (problem, values) => out.push({ case: problem, values });
  const string = (object, key) => blank(object[key]) && fail("missing-string", { key });
  const exists = (rel, label, base) => fs.existsSync(path.resolve(base, rel)) || fail("path-missing", { label, path: rel });
  const kind = kindOf(file);
  if (kind === "marketplace") {
    for (const key of ["version", "description"]) string(data, key);
    if (!Array.isArray(data.plugins) || data.plugins.length === 0) {
      fail("missing-plugins");
      return out;
    }
    const names = new Set();
    for (const [index, plugin] of data.plugins.entries()) {
      const label = `plugins[${index}]`;
      if (!isObject(plugin)) {
        fail("plugin-not-object", { label });
        continue;
      }
      // A plugin's version is release-please's, stamped at release time, never in the manifest.
      if (blank(plugin.description)) fail("plugin-description", { label });
      if (names.has(plugin.name)) fail("duplicate-plugin", { name: plugin.name });
      names.add(plugin.name);
      if (typeof plugin.metadata?.recommended !== "boolean") fail("recommended-not-boolean", { label });
      if (typeof plugin.source === "string") exists(plugin.source, `${label}.source`, root);
    }
  }
  return out;
}

function jsonProblems(root, files) {
  const found = [];
  for (const file of files) {
    let data;
    try {
      data = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") continue;
      found.push({ file, case: "invalid-json", values: { reason: error.message } });
      continue;
    }
    for (const problem of problemsOf(root, file, data)) found.push({ file, ...problem });
  }
  return found;
}

module.exports = (ctx) => {
  const root = path.resolve(path.dirname(ctx.abs), "..");
  const files = trackedFiles(root).filter((f) => f.endsWith(".json") && !EXCLUDED.some((dir) => f.startsWith(dir)));
  return jsonProblems(root, files).map(({ file, case: kind, values }) => ({ file: path.relative(ctx.root, path.join(root, file)), line: 1, offending: file, case: kind, values }));
};
module.exports.problemsOf = problemsOf;
module.exports.jsonProblems = jsonProblems;
