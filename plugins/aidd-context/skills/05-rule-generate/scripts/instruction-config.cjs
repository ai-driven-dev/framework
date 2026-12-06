"use strict";
// The Kilo and OpenCode configs that load rule copies through a glob in their "instructions" array.
// An entry is inserted at the parsed offsets, so comments, line endings and existing entries stay in place.
const { createScanner, parseTree, SyntaxKind } = require("./lib/jsonc-parser.cjs");
const { refuse } = require("./lib/cli.cjs");
const { planChange } = require("./rule-project.cjs");
const { quote } = require("./rule-hosts.cjs");

function readConfig(file, text, glob) {
  const errors = [];
  const root = parseTree(text, errors, { allowTrailingComma: true });
  if (errors.length || root?.type !== "object") refuse(`${file} must be a valid JSON or JSONC object.`);
  const fields = root.children.filter((property) => property.children[0].value === "instructions");
  const instructions = fields[0]?.children[1];
  if (fields.length > 1 || (instructions && (instructions.type !== "array" || instructions.children.some((item) => item.type !== "string")))) {
    refuse(`${file} must have at most one "instructions" field, an array of strings, before adding ${quote(glob)}.`);
  }
  return { file, text, root, instructions };
}

const hasGlob = (config, glob) => config.instructions?.children.some((item) => item.value === glob);
const lineStart = (text, offset) => text.lastIndexOf("\n", offset - 1) + 1;
const whitespace = /^[ \t]*$/;

// Insert around the AST offsets so comments, line endings and all existing entries remain in place.
function appendConfigEntry(text, container, entry) {
  const last = container.children.at(-1);
  const from = last ? last.offset + last.length : container.offset + 1;
  const close = container.offset + container.length - 1;
  const tail = text.slice(from, close);
  const trailing = createScanner(tail, true).scan() === SyntaxKind.CommaToken;
  const separator = last && !trailing ? "," : "";
  const closingLine = lineStart(text, close);
  const closingIndent = text.slice(closingLine, close);
  if (closingLine >= from && whitespace.test(closingIndent)) {
    const lastIndent = last ? text.slice(lineStart(text, last.offset), last.offset) : null;
    const indent = lastIndent !== null && whitespace.test(lastIndent) ? lastIndent : closingIndent + (closingIndent.includes("\t") ? "\t" : "  ");
    const eol = text[closingLine - 2] === "\r" ? "\r\n" : "\n";
    return text.slice(0, from) + separator + text.slice(from, closingLine) + indent + entry + (trailing ? "," : "") + eol + text.slice(closingLine);
  }
  const space = (last || tail) && !/\s$/.test(tail) ? " " : "";
  return text.slice(0, from) + separator + tail + space + entry + (trailing ? "," : "") + text.slice(close);
}

// The config is never a conflict and never cleaned up: a glob matching no rule is harmless.
function planConfig(plan, project, config, selection, selected) {
  const { glob } = config;
  const found = config.files.map((file) => [file, project.readRaw(file)])
    .filter(([, text]) => text !== null)
    .map(([file, text]) => readConfig(file, text, glob));
  const chosen = selected && found.find(({ file }) => file === selected);
  if (selected && !chosen) refuse(`${selection} must name an existing config: ${config.files.join(", ")}.`);
  const existing = found.find((candidate) => hasGlob(candidate, glob));
  if (existing) {
    if (chosen && chosen !== existing) refuse(`${quote(glob)} is already in ${existing.file}.`);
    return;
  }
  if (!found.length) {
    planChange(plan, config.create ?? config.files[0], null, `{\n  "instructions": [${quote(glob)}]\n}\n`);
    return;
  }
  if (found.length > 1 && !chosen) refuse(`Choose a config with ${selection}: ${found.map(({ file }) => file).join(" and ")}.`);
  const { file, text, root, instructions } = chosen || found[0];
  const entry = quote(glob);
  planChange(plan, file, text, appendConfigEntry(text, instructions ?? root, instructions ? entry : `"instructions": [${entry}]`));
}

module.exports = { planConfig };
