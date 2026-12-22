"use strict";
// A rule's source under aidd_docs/rules: the request that creates it, the file that keeps it, and the checks both pass.
const { refuse, failureOf } = require("./lib/cli.cjs");
const { readJsonInput } = require("./lib/project-files.cjs");
const { isObject, selectTools, validateDescriptionAndBody } = require("./lib/request-fields.cjs");
const { validateNativeOptions } = require("./lib/native-options.cjs");
const { HOSTS, TOOLS, quote, isScoped, yamlList } = require("./rule-hosts.cjs");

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

const isGlob = (value) => typeof value === "string" && value !== "" && !GLOB_FORBIDDEN.test(value);
const isGlobRequest = (value) => typeof value === "string" && expandBraces(value).every(isGlob);

// A host with no rule frontmatter reads its rules through the AGENTS.md index, which holds no host field.
const nativeRules = (tool) => ({
  reserved: HOSTS[tool].managedFields ?? [],
  unsupported: HOSTS[tool].frontmatter ? undefined : "rules take no native field on this host.",
});

function validateRule(rule) {
  const categoryIndex = CATEGORIES.indexOf(rule.category);
  const slugMatches = typeof rule.slug === "string" && SLUG.test(rule.slug) && rule.slug[0] === String(categoryIndex);
  if (categoryIndex < 0 || !slugMatches) refuse("Invalid category or slug.");
  validateDescriptionAndBody(rule);
  if (!Array.isArray(rule.paths) || !rule.paths.every(isGlobRequest)) refuse("Paths must be non-empty globs without a comma outside a brace group, or a newline.");
  const targets = selectTools(rule.targets, TOOLS);
  const nativeOptions = rule.nativeOptions === undefined ? {} : rule.nativeOptions;
  validateNativeOptions(nativeOptions, targets, nativeRules);
  return { ...rule, paths: [...new Set(rule.paths.flatMap(expandBraces))], targets, nativeOptions };
}

function parseJson(text, message) {
  try {
    return JSON.parse(text);
  } catch {
    return refuse(message);
  }
}

// A YAML single-quoted scalar escapes a quote by doubling it; any other text is JSON, which covers the double-quoted form.
const SINGLE_QUOTED = /^'((?:[^']|'')*)'$/;
function parseScalar(text, message) {
  const single = SINGLE_QUOTED.exec(text);
  return single ? single[1].replaceAll("''", "'") : parseJson(text, message);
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
    if (description) rule.description = parseScalar(description[1], unparseable);
    else if (glob) rule.paths.push(parseScalar(glob[1], unparseable));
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

// A source the writer cannot read is a finding, not a refusal: it must not block an operation on another rule.
function loadSources(project) {
  const sources = new Map();
  const findings = [];
  for (const category of project.list(SOURCE_DIR)) {
    for (const name of project.list(`${SOURCE_DIR}/${category}`)) {
      if (!name.endsWith(SOURCE_EXTENSION)) continue;
      const relativePath = `${SOURCE_DIR}/${category}/${name}`;
      try {
        sources.set(relativePath, parseSource(project.read(relativePath), relativePath));
      } catch (thrown) {
        const { error } = failureOf(thrown);
        if (error.code !== "REFUSED") throw thrown;
        findings.push({ path: relativePath, message: error.message });
      }
    }
  }
  return { sources, findings };
}

module.exports = { SOURCE_DIR, SOURCE_EXTENSION, validateRule, readRequest, sourcePath, renderSource, loadSources };
