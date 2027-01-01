/** The memory hook and the project-memory skill ship apart: each holds this file byte for byte. */

const QUOTE_PREFIX = /^(?:\s{0,3}>)+\s?/u;
const FENCE_OPENER = /^(`{3,}|~{3,})(.*)$/u;
const FENCE_CLOSER = /^(`{3,}|~{3,})\s*$/u;
const INDENTED = /^(?: {4}|\t)/u;
const LIST_ITEM_START = /^\s*(?:[-*+]|\d+[.)])\s/u;
const FRONT_MATTER_FENCE = /^---\s*$/u;
const DESCRIPTION = /^description:\s*(\S.*?)\s*$/u;
const HARD_BREAK = /(?: {2,}|\\)$/u;

/** A line's fence marker, or null; a backtick fence's info string holds no backtick. */
function fenceOpener(line) {
  const match = FENCE_OPENER.exec(line);
  if (match === null || (match[1][0] === "`" && match[2].includes("`"))) return null;
  return match[1];
}

const COMMENT_OPEN = "<!--";
const COMMENT_CLOSE = "-->";

/** The line without its HTML comments, and whether a comment is still open at its end. */
function withoutComments(line, open) {
  let kept = "";
  let rest = line;
  let inside = open;
  for (;;) {
    const marker = inside ? COMMENT_CLOSE : COMMENT_OPEN;
    const at = rest.indexOf(marker);
    if (at === -1) return { text: inside ? kept : kept + rest, open: inside };
    if (!inside) kept += rest.slice(0, at);
    rest = rest.slice(at + marker.length);
    inside = !inside;
  }
}

/** The line index where a front matter ends (the closing `---`), or -1 when the text has none. */
function frontMatterEnd(lines) {
  if (!FRONT_MATTER_FENCE.test(lines[0] ?? "")) return -1;
  return lines.findIndex((line, index) => index > 0 && FRONT_MATTER_FENCE.test(line));
}

/** The `description` of the text's front matter, out of its quotes, or null. Limit: one line, never a YAML block. */
function descriptionOf(content) {
  const lines = content.split(/\r?\n/u);
  const line = lines.slice(1, Math.max(1, frontMatterEnd(lines))).find((candidate) => DESCRIPTION.test(candidate));
  return line === undefined ? null : DESCRIPTION.exec(line)[1].replace(/^(["'])(.*)\1$/u, "$2");
}

/** Each line with its kind; `text` drops comments, `hardBreak` marks a trailing break. */
function markdownLines(content) {
  const lines = content.split("\n").map((line) => line.replace(/\r$/u, ""));
  const frontEnd = frontMatterEnd(lines);
  const result = [];
  let fence = null;
  let comment = false;
  let list = false;
  let previousFlat = true;

  for (const [index, source] of lines.entries()) {
    const entry = { number: index + 1, source, text: "", kind: "text", hardBreak: HARD_BREAK.test(source) };
    result.push(entry);
    if (index <= frontEnd) {
      entry.kind = "front";
      continue;
    }
    const unquoted = source.replace(QUOTE_PREFIX, "").trim();
    if (fence !== null) {
      entry.kind = "fence";
      const closer = FENCE_CLOSER.exec(unquoted);
      if (closer && closer[1][0] === fence[0] && closer[1].length >= fence.length) fence = null;
      continue;
    }
    const stripped = withoutComments(source, comment);
    const startedInComment = comment;
    comment = stripped.open;
    entry.text = stripped.text.trim();
    if (!startedInComment) {
      fence = fenceOpener(unquoted);
      if (fence !== null) {
        entry.kind = "fence";
        entry.text = "";
        continue;
      }
    }
    if (entry.text === "" && source.trim() !== "") {
      entry.kind = "comment";
      continue;
    }
    if (entry.text === "") {
      previousFlat = true;
      continue;
    }
    if (INDENTED.test(source) && previousFlat && !list) {
      entry.kind = "code";
      entry.text = "";
      continue;
    }
    if (LIST_ITEM_START.test(source)) list = true;
    else if (!/^\s/u.test(source)) list = false;
    previousFlat = false;
  }

  return result;
}

/** Each prose, list, table, heading or quote line; not front matter, fence, comment or code. */
function proseLines(source) {
  return markdownLines(source).filter(({ kind, text }) => kind === "text" && text !== "");
}

module.exports = { descriptionOf, markdownLines, proseLines };
