"use strict";
// The Kilo and OpenCode configs that load rule copies through a glob in their "instructions" array.
const { hasEntry, withEntry, replacedEntry, newConfig } = require("./lib/instructions-entry.cjs");
const { refuse } = require("./lib/cli.cjs");
const { planChange } = require("./rule-project.cjs");
const { quote } = require("./rule-hosts.cjs");

// Only the config the writer modifies must parse; any other candidate stays untouched, malformed or not.
const PROBLEMS = {
  "not-an-object": (file) => `${file} must be a valid JSON or JSONC object.`,
  "not-a-list": (file, glob) => `${file} must have an "instructions" array before adding ${quote(glob)}.`,
};

// The config is never a conflict and never cleaned up: a glob matching no rule is harmless.
function planConfig(plan, project, config, selection, selected) {
  const { glob } = config;
  const found = config.files.map((file) => ({ file, text: project.readRaw(file) })).filter(({ text }) => text !== null);
  for (const candidate of config.formerGlob ? found : []) {
    const replaced = replacedEntry(candidate.text, config.formerGlob, glob);
    if (replaced) return planChange(plan, candidate.file, candidate.text, replaced);
  }
  const chosen = selected && found.find(({ file }) => file === selected);
  if (selected && !chosen) refuse(`${selection} must name an existing config: ${config.files.join(", ")}.`);
  const existing = found.find(({ text }) => hasEntry(text, glob));
  if (existing) {
    if (chosen && chosen !== existing) refuse(`${quote(glob)} is already in ${existing.file}.`);
    return;
  }
  if (!found.length) {
    planChange(plan, config.create ?? config.files[0], null, newConfig(glob));
    return;
  }
  if (found.length > 1 && !chosen) refuse(`Choose a config with ${selection}: ${found.map(({ file }) => file).join(" and ")}.`);
  const target = chosen || found[0];
  const { text, problem } = withEntry(target.text, glob);
  if (problem) refuse(PROBLEMS[problem](target.file, glob));
  planChange(plan, target.file, target.text, text);
}

module.exports = { planConfig };
