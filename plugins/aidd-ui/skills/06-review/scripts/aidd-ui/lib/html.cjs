const { createHash } = require("node:crypto");

const STYLESHEET_LINK = '<link rel="stylesheet" href="../tokens.css">';
// No specificity: any font a render sets wins.
const FONT_FLOOR = ":where(html) { font-family: system-ui, sans-serif; }";

/** `text` as HTML text or as an attribute value. */
const escaped = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const inline = (text) => escaped(text).replace(/`([^`]+)`/g, "<code>$1</code>");

const cellsOf = (line) => line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map((cell) => cell.trim());
const isRule = (line) => /^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(line ?? "");

/** Front matter is dropped: the checks read it, a person does not. */
function documentOf(text) {
  const lines = text.replaceAll("\r", "").split("\n");
  const html = [];
  const end = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  if (end > 0) lines.splice(0, end + 1);
  for (let at = 0; at < lines.length; ) {
    const line = lines[at];
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (!line.trim()) at++;
    else if (heading) {
      html.push(`<h${heading[1].length}>${inline(heading[2].trim())}</h${heading[1].length}>`);
      at++;
    } else if (/^- /.test(line)) {
      const items = [];
      for (; at < lines.length && /^- /.test(lines[at]); at++) items.push(`<li>${inline(lines[at].slice(2))}</li>`);
      html.push(`<ul>${items.join("")}</ul>`);
    } else if (/^\s*\|/.test(line) && isRule(lines[at + 1])) {
      const rows = [];
      for (at += 2; at < lines.length && /^\s*\|/.test(lines[at]); at++) rows.push(`<tr>${cellsOf(lines[at]).map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`);
      html.push(`<div class="scroll"><table><thead><tr>${cellsOf(line).map((cell) => `<th>${inline(cell)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`);
    } else {
      const rows = [];
      for (; at < lines.length && lines[at].trim() && !/^(#{1,3} |- )/.test(lines[at]); at++) rows.push(lines[at].trim());
      html.push(`<p>${inline(rows.join(" "))}</p>`);
    }
  }
  return `<article class="doc">${html.join("\n")}</article>`;
}

/** `doc` with its stylesheet link replaced by the system font floor, then the tokens if any. */
const inlined = (doc, tokens) => doc.replaceAll(STYLESHEET_LINK, () => `<style>\n${FONT_FLOOR}\n${tokens ?? ""}</style>`);

/** The states other than `state`. A component inside a screen's state keeps its own: `default` in a screen's `error`. */
const otherStates = (state) => `[data-state]:not([data-state=${JSON.stringify(state)}]):not([data-state] [data-state])`;

/** What the page shows, hashed: each variant's name, each file's path and text, in order. */
/** A review is kept only for the same fingerprint. */
const fingerprintOf = (variants) => createHash("sha256").update(JSON.stringify(variants.map(({ name, files }) => [name, files.map(({ path, text }) => [path, text])]))).digest("hex");

module.exports = { escaped, documentOf, inlined, otherStates, fingerprintOf, STYLESHEET_LINK, FONT_FLOOR };
