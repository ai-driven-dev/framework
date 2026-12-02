// `tokens` and `extract` write it through the same function; nobody writes it by hand.
const fs = require("node:fs");
const path = require("node:path");
const { list } = require("./markdown.cjs");
const { systemOf, fm, breakpointRows, breakpointsOf } = require("./model.cjs");
const { TOKENS_FILE, RESOLVER_FILE, besideTokens } = require("./project.cjs");

const RESOLVER_VERSION = "2025.10";
const MEDIA_EXTENSION = "dev.ai-driven.media"; // a breakpoint's media query, verbatim: DTCG has no place for one
const MODIFIERS = ["theme", "platform", "breakpoint"]; // the modifiers a Resolver can hold, weakest first: a context's kind, its modifier's name
const FOLDERS = { theme: "themes", platform: "platforms", breakpoint: "breakpoints" };
const MIN_THEMES_FOR_MODIFIER = 2;
const QUERY_COLUMN = "Query";

const fileOf = (kind, name) => `${FOLDERS[kind]}/${name}.json`;

/** The `resolutionOrder` step that applies a modifier. */
const orderRef = (modifier) => `#/modifiers/${modifier}`;

/** The theme modifier is there from two themes on; the platform and breakpoint modifiers once a context other than the first has a file. A context lists a file only when `exists(file)` says it is there. */
function resolverOf({ themes, platforms, breakpoints, queries, exists }) {
  const modifiers = {};
  const order = [{ $ref: "#/sets/base" }];
  const add = (kind, modifier) => {
    modifiers[kind] = modifier;
    order.push({ $ref: orderRef(kind) });
  };
  const contextsOf = (kind, names) => Object.fromEntries(names.map((name, at) => [name, at > 0 && exists(fileOf(kind, name)) ? [{ $ref: fileOf(kind, name) }] : []]));
  const held = (kind, names) => names.slice(1).filter((name) => exists(fileOf(kind, name)));
  if (themes.length >= MIN_THEMES_FOR_MODIFIER) add("theme", { default: themes[0], contexts: contextsOf("theme", themes) });
  if (held("platform", platforms).length) add("platform", { default: platforms[0], contexts: contextsOf("platform", platforms) });
  const placed = held("breakpoint", breakpoints);
  if (placed.length) {
    const names = [breakpoints[0], ...placed];
    const extension = Object.fromEntries(placed.filter((name) => queries[name]).map((name) => [name, queries[name]]));
    add("breakpoint", { default: breakpoints[0], contexts: contextsOf("breakpoint", names), $extensions: { [MEDIA_EXTENSION]: extension } });
  }
  return order.length > 1 ? { version: RESOLVER_VERSION, sets: { base: { sources: [{ $ref: TOKENS_FILE }] } }, modifiers, resolutionOrder: order } : null;
}

/** A breakpoint's query is its `## Breakpoints` row's `Query`. */
function resolverOfProject(project) {
  const system = systemOf(project);
  if (!system) return null;
  const [themes, platforms] = ["themes", "platforms"].map((key) => list(fm(system)[key]));
  const breakpoints = breakpointsOf(system);
  const queries = Object.fromEntries(breakpointRows(system).map((row) => [row.Name, row[QUERY_COLUMN]]));
  const dir = path.join(project.root, path.posix.dirname(project.tokensFile));
  return resolverOf({ themes, platforms, breakpoints, queries, exists: (file) => fs.existsSync(path.join(dir, file)) });
}

/** A token file or the Resolver as it is written to disk. */
const jsonText = (tree) => `${JSON.stringify(tree, null, 2)}\n`;

/** Writes the Resolver beside tokens.json; returns whether there was one to write. */
function writeResolver(project) {
  const resolver = resolverOfProject(project);
  if (resolver === null) return false;
  fs.writeFileSync(path.join(project.root, besideTokens(project, RESOLVER_FILE)), jsonText(resolver));
  return true;
}

module.exports = { MIN_THEMES_FOR_MODIFIER, MODIFIERS, resolverOf, resolverOfProject, writeResolver, jsonText, fileOf, orderRef, RESOLVER_VERSION, MEDIA_EXTENSION };
