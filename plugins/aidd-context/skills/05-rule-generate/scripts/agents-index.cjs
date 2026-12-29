"use strict";
// The aidd_rules block of the root AGENTS.md: one line per rule a host reads through the index, between two marks.
const { isScoped, codeList, isIndexed } = require("./rule-hosts.cjs");
const { sha256 } = require("./legacy-formats.cjs");

const AGENTS = "AGENTS.md";
const INDEX_START = "<!-- aidd_rules:start -->";
const INDEX_END = "<!-- aidd_rules:end -->";
const INDEX_INTRO = "Before editing a file, read each rule whose scope matches it.";
const INDEX_MARK = /^<!-- aidd_rules:(start|end)(.*?)-->$/gm;
const INDEX_PRESENT = /^<!-- aidd_rules:start/m;
const FENCED_CODE = /^```[\s\S]*?^```/gm;
const TITLE_LINE = /^# (.+)$/m;
// A block of an earlier release carries its signature in the start mark; the current one carries a single space.
const LEGACY_INDEX_SIGNATURE = /^ sha256=([a-f0-9]{64}) separator=([01]) $/;
const CURRENT_INDEX_SUFFIX = " ";

// `kept` maps the path of a source the writer cannot read to the line it already has: that line stays as it was.
function indexLines(sources, kept = new Map()) {
  const lines = [...sources]
    .filter(([, rule]) => isIndexed(rule))
    .map(([relativePath, rule]) => {
      const scope = isScoped(rule) ? codeList(rule.paths) : "all files";
      const title = TITLE_LINE.exec(rule.body.replace(FENCED_CODE, ""))?.[1].trim() || rule.slug;
      return [relativePath, `- ${scope}: [${title}](${relativePath})`];
    });
  return [...lines, ...kept].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, line]) => line);
}

// The index lines already in the block that point at one of these paths.
function indexLinesOf(text, paths) {
  const [start, end] = [...text.matchAll(INDEX_MARK)];
  if (!start || !end) return new Map();
  const block = text.slice(start.index, end.index).split("\n");
  return new Map(paths.flatMap((path) => block.filter((line) => line.endsWith(`](${path})`)).map((line) => [path, line])));
}

const indexBlock = (lines) => (lines.length ? `${INDEX_START}\n${INDEX_INTRO}\n\n${lines.join("\n")}\n${INDEX_END}\n` : "");

function separatorBefore(text) {
  if (!text || text.endsWith("\n\n")) return "";
  return text.endsWith("\n") ? "\n" : "\n\n";
}

// Where a signed legacy block begins, or null when its signature does not hold.
function legacyBlockStart(text, start, end) {
  const signature = LEGACY_INDEX_SIGNATURE.exec(start[2]);
  if (!signature) return null;
  const [, expectedHash, separator] = signature;
  const payload = text.slice(start.index + start[0].length + 1, end.index);
  if (sha256(`separator=${separator}\n${payload}`) !== expectedHash) return null;
  if (separator === "1" && text[start.index - 1] !== "\n") return null;
  return start.index - Number(separator);
}

// The AGENTS.md text holding these lines, or null when its existing block cannot be trusted.
function reindexAgents(text, lines) {
  const block = indexBlock(lines);
  const marks = [...text.matchAll(INDEX_MARK)];
  if (!marks.length) return block ? text + separatorBefore(text) + block : text;
  const [start, end] = marks;
  if (marks.length !== 2 || start[1] !== "start" || end[1] !== "end") return null;
  const markEnd = end.index + end[0].length;
  const blockEnd = markEnd + (text[markEnd] === "\n" ? 1 : 0);
  const isLegacy = start[2] !== CURRENT_INDEX_SUFFIX;
  const blockStart = isLegacy ? legacyBlockStart(text, start, end) : start.index;
  if (blockStart === null) return null;
  if (block) return text.slice(0, start.index) + block + text.slice(blockEnd);
  const prefix = text.slice(0, blockStart);
  const trimmed = !isLegacy && prefix.endsWith("\n\n") ? prefix.slice(0, -1) : prefix;
  return trimmed + text.slice(blockEnd);
}

module.exports = { AGENTS, INDEX_PRESENT, indexLines, indexLinesOf, reindexAgents };
