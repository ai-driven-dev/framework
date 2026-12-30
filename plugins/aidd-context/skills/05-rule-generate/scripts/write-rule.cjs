#!/usr/bin/env node
"use strict";
// Usage: node write-rule.cjs --project <abs dir> (--input <request.json> --tools <ids> | --remove <category>/<slug> | --publish [--tools <ids>]) [--plan] [--force] [--kilo-config <file>] [--opencode-config <file>]
// Tool ids: claude,cursor,copilot,antigravity,codex,opencode,kilo,kiro,kimi.
// Writes a rule source under aidd_docs/rules and publishes it to each host it targets.
// Exit 0 ok, 1 refusal, 2 usage error, 3 filesystem error, 4 writer bug. Prints one JSON object on stdout; `findings`, when any, lists each unreadable existing source by path, left untouched.
const path = require("node:path");
const { UsageError, refuse, parseOptions, runWriter } = require("./lib/cli.cjs");
const { HOSTS, TOOLS, isScoped, renderCopy, copyTools, isIndexed } = require("./rule-hosts.cjs");
const { selectTools } = require("./lib/request-fields.cjs");
const { refuseBrokenContract } = require("./lib/contract-check.cjs");
const engine = require("./lib/engine.cjs");
const { SOURCE_DIR, SOURCE_EXTENSION, validateRule, readRequest, sourcePath, renderSource, loadSources } = require("./rule-source.cjs");
const { isLegacySigned } = require("./legacy-formats.cjs");
const { AGENTS, INDEX_PRESENT, indexLines, indexLinesOf, reindexAgents } = require("./agents-index.cjs");
const { planConfig } = require("./instruction-config.cjs");
const { planLoader } = require("./scoped-rules-loader.cjs");
const { openProject, planChange, toOperations, applyPlan } = require("./rule-project.cjs");

const CONFIG_SELECTION = { kilo: "--kilo-config", opencode: "--opencode-config" };
const OPTIONS = { flags: ["--publish", "--plan", "--force"], values: ["--project", "--tools", "--input", "--remove", ...Object.values(CONFIG_SELECTION)] };
const ACTIONS = ["--input", "--remove", "--publish"];
const TITLE_PREFIX = "# ";

// ---------- command line ----------

function readOptions(argv) {
  const options = parseOptions(argv, OPTIONS);
  if (!options["--project"]) throw new UsageError("--project is required.");
  if (ACTIONS.filter((name) => name in options).length !== 1) throw new UsageError(`Choose exactly one of ${ACTIONS.join(", ")}.`);
  if (options["--input"] && !options["--tools"]) throw new UsageError("--input requires --tools.");
  return options;
}

// ---------- planning: decides every write, delete and conflict, touches nothing ----------

// Targets only grow: --tools adds hosts to a rule, never drops one.
function collectItems(options, sources, findings) {
  const tools = options["--tools"] ? selectTools(options["--tools"].split(","), TOOLS) : [];
  if (options["--input"]) return [itemFromRequest(options["--input"], tools, sources, findings)];
  if (options["--remove"]) return [itemFromRemoval(options["--remove"], sources, findings)];
  return [...sources.values()].map((prior) => ({ rule: { ...prior, targets: selectTools([...prior.targets, ...tools], TOOLS) }, prior }));
}

const withFinalNewline = (text) => (text.endsWith("\n") ? text : `${text}\n`);

function itemFromRequest(file, tools, sources, findings) {
  const rule = validateRule({ paths: [], ...readRequest(file), targets: tools });
  if (!rule.body.startsWith(TITLE_PREFIX)) refuse("Body must start with a `# <title>` line.");
  const unreadable = findings.find((finding) => finding.path === sourcePath(rule));
  if (unreadable) refuse(unreadable.message);
  const prior = sources.get(sourcePath(rule));
  const targets = selectTools([...(prior ? prior.targets : []), ...tools], TOOLS);
  const written = { ...rule, body: withFinalNewline(rule.body), targets, nativeOptions: { ...prior?.nativeOptions, ...rule.nativeOptions } };
  refuseBrokenContract(engine, path.join(__dirname, "contract.json"), sourcePath(written), renderSource(written));
  return { rule: written, prior };
}

function itemFromRemoval(identity, sources, findings) {
  const relativePath = `${SOURCE_DIR}/${identity}${SOURCE_EXTENSION}`;
  const unreadable = findings.find((finding) => finding.path === relativePath);
  if (unreadable) refuse(unreadable.message);
  const prior = sources.get(relativePath);
  if (!prior) refuse("Cannot remove an absent rule.");
  return { rule: prior, prior, deleting: true };
}

function planChanges(project, options) {
  const { sources, findings } = loadSources(project);
  const items = collectItems(options, sources, findings);
  const plan = { writes: new Map(), conflicts: [] };
  const finalSources = planRuleFiles(plan, project, items, sources);
  for (const [tool, selection] of Object.entries(CONFIG_SELECTION)) {
    const config = HOSTS[tool].config;
    const targeted = items.some(({ rule, deleting }) => !deleting && rule.targets.includes(tool));
    const selected = options[selection];
    if (selected && !targeted) refuse(`${selection} requires a published ${tool} rule.`);
    if (targeted) planConfig(plan, project, config, selection, selected);
  }
  const scoped = [...finalSources.values()].filter((rule) => rule.targets.includes("opencode") && isScoped(rule));
  planLoader(plan, project, scoped.map((rule) => ({ file: HOSTS.opencode.path(rule), paths: rule.paths })));
  // An existing block is rebuilt too, so lines for hosts that now take copies disappear.
  const indexed = items.some((item) => isIndexed(item.rule));
  if (indexed || INDEX_PRESENT.test(project.read(AGENTS) ?? "")) planIndex(plan, project, finalSources, indexed, findings);
  return { ...plan, findings };
}

function planRuleFiles(plan, project, items, sources) {
  const finalSources = new Map(sources);
  for (const { rule, prior, deleting } of items) {
    const relativePath = sourcePath(rule);
    if (deleting) finalSources.delete(relativePath);
    else finalSources.set(relativePath, rule);
    planChange(plan, relativePath, project.read(relativePath), deleting ? null : renderSource(rule));
    for (const tool of copyTools(rule)) {
      const wanted = deleting ? null : renderCopy(rule, tool);
      const previous = prior && renderCopy(prior, tool);
      planCopy(plan, project, HOSTS[tool].path(rule), wanted, previous);
      for (const legacy of [HOSTS[tool].legacyPath?.(rule) ?? []].flat()) planCopy(plan, project, legacy, null, previous);
    }
  }
  return finalSources;
}

// A copy is the writer's when absent, legacy-signed or what the prior source rendered; any other differing copy conflicts.
function planCopy(plan, project, relativePath, wanted, previous) {
  const current = project.read(relativePath);
  if (current === wanted) return;
  const produced = current === null || current === previous || isLegacySigned(current, relativePath);
  if (!produced) plan.conflicts.push(relativePath);
  planChange(plan, relativePath, current, wanted);
}

// An untrusted block refuses only an operation that must index; any other leaves it alone.
function planIndex(plan, project, finalSources, required, findings) {
  const current = project.read(AGENTS);
  const kept = indexLinesOf(current ?? "", findings.map((finding) => finding.path));
  const next = reindexAgents(current ?? "", indexLines(finalSources, kept));
  if (next === null && required) refuse(`${AGENTS} has an aidd_rules block the writer cannot trust; repair or remove it by hand.`);
  if (next !== null) planChange(plan, AGENTS, current, next || null);
}

// ---------- output ----------

function main(argv) {
  const options = readOptions(argv);
  const project = openProject(options["--project"]);
  const plan = planChanges(project, options);
  const operations = toOperations(project, plan.writes);
  if (!options["--plan"]) applyPlan(operations, plan.conflicts, options["--force"]);
  return { files: operations.map((operation) => ({ path: operation.path, operation: operation.operation })), conflicts: plan.conflicts, ...(plan.findings.length ? { findings: plan.findings } : {}) };
}

if (require.main === module) runWriter(main);

module.exports = { TOOLS };
