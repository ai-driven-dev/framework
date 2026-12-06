"use strict";
// A rule's source under aidd_docs/rules: the request that creates it, the file that keeps it, and the checks both pass.
const { refuse } = require("./lib/cli.cjs");
const { readJsonInput } = require("./lib/project-files.cjs");
const { isObject, isFilled, isSingleLine } = require("./lib/request-fields.cjs");
const { NATIVE_KEY, isWritable } = require("./lib/native-options.cjs");
const { HOSTS, quote, isScoped, yamlList, parseTools } = require("./rule-hosts.cjs");

const REQUEST_KEYS = ["category", "slug", "description", "body", "paths", "nativeOptions"];
const CATEGORY_NAMES = ["architecture", "standards", "programming-languages", "frameworks-and-libraries", "tooling", "testing", "design-patterns", "quality", "domain", "other"];
const CATEGORIES = CATEGORY_NAMES.map((name, index) => `0${index}-${name}`);
const SLUG = /^\d-[a-z0-9]+(?:[-.@][a-z0-9]+)*$/;
const GLOB_FORBIDDEN = /[,\r\n]/;
const BRACE_GROUP = /\{([^{}]*,[^{}]*)\}/;

const SOURCE_DIR = "aidd_docs/rules";
const SOURCE_EXTENSION = ".md";
const FRONTMATTER_SOURCE = /^---\n([\s\S]*?)\n---\n\n([\s\S]*)$/;
const SOURCE_LINE = { description: /^description: (.*)$/, glob: /^ {2}- (.*)$/, targets: /^targets: \[(.*)\]$/, paths: /^paths:$/, nativeOptions: /^nativeOptions: (.*)$/ };
// A source of an earlier release, converted on its next write.
const LEGACY_SOURCE = /^<!-- aidd_rule:([^\r\n]+) -->\n/;

// A host reads a glob list with no brace syntax, so each `{a,b}` becomes one glob per alternative, innermost first.
function expandBraces(glob) {
  const group = BRACE_GROUP.exec(glob);
  if (!group) return [glob];
  const before = glob.slice(0, group.index);
  const after = glob.slice(group.index + group[0].length);
  return group[1].split(",").flatMap((alternative) => expandBraces(`${before}${alternative}${after}`));
}

const isFilledLine = (value) => isFilled(value) && isSingleLine(value);
const isGlob = (value) => typeof value === "string" && value !== "" && !GLOB_FORBIDDEN.test(value);
const isGlobRequest = (value) => typeof value === "string" && expandBraces(value).every(isGlob);

function validateNativeOptions(options, targets) {
  if (!isObject(options)) refuse("nativeOptions must be an object keyed by selected tool.");
  for (const [tool, fields] of Object.entries(options)) {
    if (!targets.includes(tool)) refuse(`Native rule options supplied for unselected tool ${tool}.`);
    if (!isObject(fields)) refuse(`${tool} native rule options must be an object.`);
    if (!Object.keys(fields).length) continue;
    if (!HOSTS[tool].frontmatter) refuse(`${tool} has no per-rule native fields.`);
    for (const [field, value] of Object.entries(fields)) {
      if (!NATIVE_KEY.test(field) || !isWritable(value, { allowsNull: true })) refuse(`Invalid native rule field ${tool}.${field}.`);
      if (HOSTS[tool].managedFields.includes(field)) refuse(`${tool}.${field} is managed by the rule writer.`);
    }
  }
}

function validateRule(rule) {
  const categoryIndex = CATEGORIES.indexOf(rule.category);
  const slugMatches = typeof rule.slug === "string" && SLUG.test(rule.slug) && rule.slug[0] === String(categoryIndex);
  if (categoryIndex < 0 || !slugMatches) refuse("Invalid category or slug.");
  if (!isFilledLine(rule.description)) refuse("Description must be a non-empty single line.");
  if (typeof rule.body !== "string" || !rule.body.trim()) refuse("Body must be non-empty.");
  if (!Array.isArray(rule.paths) || !rule.paths.every(isGlobRequest)) refuse("Paths must be non-empty globs without a comma outside a brace group, or a newline.");
  const targets = parseTools(rule.targets);
  const nativeOptions = rule.nativeOptions === undefined ? {} : rule.nativeOptions;
  validateNativeOptions(nativeOptions, targets);
  return { ...rule, paths: [...new Set(rule.paths.flatMap(expandBraces))], targets, nativeOptions };
}

function parseJson(text, message) {
  try {
    return JSON.parse(text);
  } catch {
    return refuse(message);
  }
}

function readRequest(file) {
  const request = readJsonInput(file);
  if (!isObject(request) || Object.keys(request).some((key) => !REQUEST_KEYS.includes(key))) refuse(`Request must be an object with ${REQUEST_KEYS.join(", ")}.`);
  return request;
}

const sourcePath = (rule) => `${SOURCE_DIR}/${rule.category}/${rule.slug}${SOURCE_EXTENSION}`;

function renderSource(rule) {
  const paths = isScoped(rule) ? `paths:\n${yamlList(rule.paths)}` : "";
  const configured = Object.fromEntries(Object.entries(rule.nativeOptions).filter(([, fields]) => Object.keys(fields).length));
  const native = Object.keys(configured).length ? `nativeOptions: ${quote(configured)}\n` : "";
  return `---\ndescription: ${quote(rule.description)}\n${paths}targets: [${rule.targets.join(", ")}]\n${native}---\n\n${rule.body}`;
}

function parseLegacySource(match, text, relativePath) {
  return { ...parseJson(match[1], `Unparseable source: ${relativePath}`), body: text.slice(match[0].length) };
}

function parseFrontmatterSource(match, relativePath) {
  const rule = { body: match[2], paths: [], targets: [] };
  const unparseable = `Unparseable source line in ${relativePath}.`;
  for (const line of match[1].split("\n")) {
    const description = SOURCE_LINE.description.exec(line);
    const glob = SOURCE_LINE.glob.exec(line);
    const targets = SOURCE_LINE.targets.exec(line);
    const nativeOptions = SOURCE_LINE.nativeOptions.exec(line);
    if (description) rule.description = parseJson(description[1], unparseable);
    else if (glob) rule.paths.push(parseJson(glob[1], unparseable));
    else if (targets) rule.targets = targets[1] ? targets[1].split(", ") : [];
    else if (nativeOptions && rule.nativeOptions === undefined) rule.nativeOptions = parseJson(nativeOptions[1], unparseable);
    else if (!SOURCE_LINE.paths.test(line)) refuse(unparseable);
  }
  [rule.category, rule.slug] = relativePath.slice(SOURCE_DIR.length + 1, -SOURCE_EXTENSION.length).split("/");
  return rule;
}

function parseSource(text, relativePath) {
  const legacy = LEGACY_SOURCE.exec(text);
  const current = FRONTMATTER_SOURCE.exec(text);
  let rule;
  if (legacy) rule = parseLegacySource(legacy, text, relativePath);
  else if (current) rule = parseFrontmatterSource(current, relativePath);
  else refuse(`Unrecognized source: ${relativePath}`);
  const valid = validateRule({ ...rule, paths: rule.paths ?? [], targets: rule.targets ?? [] });
  if (sourcePath(valid) !== relativePath) refuse(`Source path does not match its identity: ${relativePath}`);
  return valid;
}

function loadSources(project) {
  const sources = new Map();
  for (const category of project.list(SOURCE_DIR)) {
    for (const name of project.list(`${SOURCE_DIR}/${category}`)) {
      if (!name.endsWith(SOURCE_EXTENSION)) continue;
      const relativePath = `${SOURCE_DIR}/${category}/${name}`;
      sources.set(relativePath, parseSource(project.read(relativePath), relativePath));
    }
  }
  return sources;
}

module.exports = { SOURCE_DIR, SOURCE_EXTENSION, validateRule, readRequest, sourcePath, renderSource, loadSources };
