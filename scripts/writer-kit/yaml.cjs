"use strict";
// Source: scripts/writer-kit/yaml.cjs. Each skills/*/scripts/lib/yaml.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// The YAML frontmatter a writer emits: one `key: value` line per field, a list as `- item` lines.

// A YAML plain scalar that reads back as the same string; anything else is double-quoted, since Cursor keeps single quotes as text.
const PLAIN_SCALAR = /^[A-Za-z0-9][A-Za-z0-9 ._/,'()-]*$/;
const YAML_KEYWORD = /^(true|false|null|yes|no|on|off)$/i;

/** A boolean or a string as YAML that reads back as the same value. */
function yamlScalar(value) {
  if (typeof value === "boolean") return String(value);
  const plain = PLAIN_SCALAR.test(value) && !value.endsWith(" ") && !YAML_KEYWORD.test(value);
  return plain ? value : JSON.stringify(value);
}

/** One frontmatter field; a list goes one item per line, an empty one as `[]`. */
function yamlField([key, value]) {
  if (!Array.isArray(value)) return `${key}: ${yamlScalar(value)}`;
  if (!value.length) return `${key}: []`;
  return `${key}:\n${value.map((item) => `  - ${yamlScalar(item)}`).join("\n")}`;
}

/** A host field passed through as written: JSON is valid YAML for any value. */
const nativeYamlField = ([key, value]) => `${key}: ${JSON.stringify(value)}`;

/** A Markdown file whose body follows the frontmatter fields, or the body alone when there are none. */
function frontmatterDocument(lines, body) {
  const text = body.endsWith("\n") ? body : `${body}\n`;
  return lines.length ? `---\n${lines.join("\n")}\n---\n\n${text}` : text;
}

module.exports = { yamlField, nativeYamlField, frontmatterDocument };
