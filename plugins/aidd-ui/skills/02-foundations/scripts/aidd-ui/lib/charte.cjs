// Pure, so page and navigation agree: a token is judged by type and name, in SECTIONS order.
const { parse, over, contrast } = require("./colour.cjs");

const PATH_SEPARATOR = ".";
const WORD_SEPARATOR = /[.-]/;

/** The sections a token can land in, in the order a page shows them and they claim a token. */
const SECTIONS = ["roles", "palette", "typographie", "espacements", "arrondis", "tailles", "points-de-rupture", "autres"];

const TYPE_WORDS = ["font", "type", "text"];
const SPACE_WORDS = ["space", "spacing", "gap", "inset", "padding", "margin"];
const RADIUS_WORDS = ["radius", "corner", "round"];
const SIZE_WORDS = ["size", "height", "width", "touch", "control"];
const LINE_HEIGHT = /(^|\.)line-height(\.|$)/;

const wordsOf = (name) => name.split(WORD_SEPARATOR);
const hasWord = (name, words) => wordsOf(name).some((word) => words.includes(word));
const under = (name, groups) => groups.some((group) => name === group || name.startsWith(`${group}${PATH_SEPARATOR}`));

/** The section of one token. */
function sectionOf({ name, type }, primitives) {
  if (type === "color") return under(name, primitives) ? "palette" : "roles";
  if (type === "fontFamily" || type === "fontWeight") return "typographie";
  if (type === "number" && LINE_HEIGHT.test(name)) return "typographie";
  if (type !== "dimension") return "autres";
  if (hasWord(name, TYPE_WORDS)) return "typographie";
  if (hasWord(name, SPACE_WORDS)) return "espacements";
  if (hasWord(name, RADIUS_WORDS)) return "arrondis";
  if (hasWord(name, SIZE_WORDS)) return "tailles";
  return "autres";
}

function charteOf(entries, primitives, citations) {
  const held = Object.fromEntries(SECTIONS.map((id) => [id, []]));
  for (const entry of entries) {
    const id = sectionOf(entry, primitives);
    held[id].push(id === "roles" ? { ...entry, cites: citations.get(entry.name) ?? [] } : entry);
  }
  return held;
}

const COLOUR_GROUP = /^color\./;
const TEXT_ROLE = /^text([.-]|$)/;
const TEXT_ON = /^text-on-(.+)$/;
const NON_TEXT_ROLE = /^(border|focus)([.-]|$)/;
const FOCUS_ROLE = /^focus([.-]|$)/;
const GROUNDS = ["background", "surface"];
const TEXT_RATIO = 4.5;
const LARGE_TEXT_RATIO = 3;
const NON_TEXT_RATIO = 3;

const keyOf = (name) => name.replace(COLOUR_GROUP, "");

/** What a ratio earns: "aa", "large" (AA, large text only) or "fail"; non-text has no large. */
const verdictOf = (ratio, nonText) => {
  if (ratio >= (nonText ? NON_TEXT_RATIO : TEXT_RATIO)) return "aa";
  return !nonText && ratio >= LARGE_TEXT_RATIO ? "large" : "fail";
};

/** `text-on-X` is read on role `X`; other text, border, focus roles on background and surface. */
function contrastOf(roles, values) {
  const byKey = new Map(roles.map(({ name }) => [keyOf(name), name]));
  const pairs = roles.flatMap(({ name }) => {
    const key = keyOf(name);
    const on = TEXT_ON.exec(key);
    if (on) return byKey.has(on[1]) ? [{ fg: name, bgs: [byKey.get(on[1])], nonText: false }] : [];
    const nonText = NON_TEXT_ROLE.test(key);
    if (!nonText && !TEXT_ROLE.test(key)) return [];
    return [{ fg: name, bgs: GROUNDS.filter((ground) => byKey.has(ground)).map((ground) => byKey.get(ground)), nonText }];
  }).filter((pair) => pair.bgs.length);
  const columns = [...new Set(pairs.flatMap((pair) => pair.bgs))];
  const rows = pairs.map(({ fg, bgs, nonText }) => ({
    fg,
    nonText,
    cells: columns.map((bg) => {
      if (!bgs.includes(bg)) return null;
      const [front, back] = [parse(values.get(fg) ?? ""), parse(values.get(bg) ?? "")];
      if (!front || !back || back.a < 1) return null;
      const ratio = contrast(over(front, back), back);
      return { ratio, verdict: verdictOf(ratio, nonText) };
    }),
  }));
  return { columns, rows };
}

/** The grounds no focus role shows on, each with the one that comes closest: a ring may hold several colours. */
function weakFocusOf(roles, values) {
  const { columns, rows } = contrastOf(roles, values);
  const rings = rows.filter(({ fg }) => FOCUS_ROLE.test(keyOf(fg)));
  return columns.flatMap((bg, at) => {
    const [closest] = rings.flatMap(({ fg, cells }) => (cells[at] ? [{ fg, bg, ratio: cells[at].ratio }] : [])).sort((a, b) => b.ratio - a.ratio);
    return closest && closest.ratio < NON_TEXT_RATIO ? [closest] : [];
  });
}

module.exports = { charteOf, contrastOf, weakFocusOf, SECTIONS, NON_TEXT_RATIO };
