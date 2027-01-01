"use strict";
// Source: scripts/writer-kit/instructions-entry.cjs. Each skills/*/scripts/lib/instructions-entry.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// One entry of the "instructions" array of an OpenCode or Kilo config, edited as text.
// An entry is inserted at the parsed offsets, so comments, line endings and existing entries stay in place.
const { createScanner, parseTree, SyntaxKind } = require("./jsonc-parser.cjs");

/** The config's root object, or null when the text is not a JSON or JSONC object. */
function parseConfig(text) {
  const errors = [];
  const root = parseTree(text, errors, { allowTrailingComma: true });
  return errors.length || root?.type !== "object" ? null : root;
}

const instructionsOf = (root) => root?.children.find((property) => property.children[0].value === "instructions")?.children[1];
const itemOf = (text, entry) => instructionsOf(parseConfig(text))?.children?.find((item) => item.value === entry);
const hasEntry = (text, entry) => itemOf(text, entry) !== undefined;

const lineStart = (text, offset) => text.lastIndexOf("\n", offset - 1) + 1;
const whitespace = /^[ \t]*$/;

// Insert around the AST offsets so comments, line endings and all existing entries remain in place.
function appended(text, container, entry) {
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

/** The config with `entry` last in its list, as `{ text }`, or the `{ problem }` that stops the edit. */
function withEntry(text, entry) {
  const root = parseConfig(text);
  if (!root) return { problem: "not-an-object" };
  const instructions = instructionsOf(root);
  if (instructions && instructions.type !== "array") return { problem: "not-a-list" };
  const quoted = JSON.stringify(entry);
  return { text: appended(text, instructions ?? root, instructions ? quoted : `"instructions": [${quoted}]`) };
}

/** The config with `former` replaced by `entry` at the same offsets, or null when it does not hold it. */
function replacedEntry(text, former, entry) {
  const item = itemOf(text, former);
  return item ? text.slice(0, item.offset) + JSON.stringify(entry) + text.slice(item.offset + item.length) : null;
}

/** A new config holding only `entry`. */
const newConfig = (entry) => `{\n  "instructions": [${JSON.stringify(entry)}]\n}\n`;

module.exports = { hasEntry, withEntry, replacedEntry, newConfig };
