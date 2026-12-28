#!/usr/bin/env node
"use strict";
// Usage: node scaffold-flow.cjs <plan.json|-> <flow-folder>; writes the flow's SKILL.md and phase actions, only when missing, and refreshes its runtime copy.
// Plan: {name, description, argument (argument hint text after the optional --auto, e.g. request | ticket), title, request, phases: [{slug, title, input, routes: {<outcome>: <phase slug or end id>}}], ends: [{id, label}], rules?: [string], taskFolder?: string}.
// The first phase is where the entry routes; each phase action gets one terminal per outcome, left for the model to draw its steps and edges.
// Exit 0 written, 1 refused plan or template, 2 usage.
const fs = require("node:fs");
const path = require("node:path");
const flowGraph = require("./custom/flow-graph.cjs");
const { PALETTE, classOf, stopsOf } = require("./custom/graph-drawing.cjs");

const EXIT_WRITTEN = 0;
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
const ARGUMENT_COUNT = 2;
const STDIN = 0;
const STDIN_ARGUMENT = "-";
const SKILL = path.resolve(__dirname, "..");
const INDENT = "  ";
const { KEBAB, ENTRY, ROOT_KINDS, fill, phasePath, phaseNumber, readGraph, readRoot } = flowGraph;
// A flow is named as a skill is, so it may open with a number; node ids and phase slugs may not.
const FLOW_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
// A character that ends a quoted Mermaid label or YAML value early, or that the flow validator's node patterns cannot hold.
const UNSAFE_TEXT = /["\]\\\n]/u;
// Where a flow keeps its task folder unless its plan says otherwise.
const DEFAULT_TASK_FOLDER = "aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/";
const DRAWING_SLOT = "{{stage frames, each holding its phases, then the class of every node}}";
const FLOW_SLOTS = ["{{name}}", "{{description}}", "{{argument}}", "{{title}}", "{{accepted request}}", "{{phase and terminal declarations}}", "{{edges}}", DRAWING_SLOT, "{{rule that holds for every phase, if any}}"];
// The classes a phase may need, since the model draws its steps after the scaffold.
const PHASE_CLASSES = Object.keys(PALETTE).filter((name) => name !== "phase");
// The steps and edges of a phase are the model's to draw: their slots stay in the written file.
const PHASE_SLOTS = ["{{NN}}", "{{phase title}}", "{{input}}", "{{steps}}", "{{outcome declarations}}", "{{edges}}"];
// The flow runtime, by its path under a skill folder, copied from this skill into each flow: the one list the sync check reads too.
const RUNTIME_FILES = ["scripts/flow-state.cjs", "scripts/messages.json", "scripts/custom/flow-graph.cjs", "assets/brief.md"];
const GRAPH_CHECK = "flow-graph";
// The graph check's finding for a phase action not written yet, which the scaffold writes beside the root.
const UNWRITTEN_PHASE = "missing-phase";

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, file), "utf8"));
const line = (name, values) => ({ name, values });
const worded = (lines) => lines.map(({ name, values }) => fill(readJson("scaffold-messages.json")[name], values));

/** The contract's sentence for a finding of the graph check. */
function sentenceOf(hit) {
  const rule = Object.values(readJson("contract.json").rules).find((candidate) => candidate.check === GRAPH_CHECK);
  return fill(rule.fix[hit.case], hit.values);
}

function template(name, slots) {
  const text = fs.readFileSync(path.join(SKILL, "assets", name), "utf8").replace(/\r\n?/gu, "\n");
  const missing = slots.filter((slot) => !text.includes(slot));
  if (missing.length > 0) throw new Error(worded([line("template-slot-missing", { template: name, slots: missing.join(", ") })])[0]);
  return text;
}

const isText = (value) => typeof value === "string";
const isFilled = (value) => isText(value) && value.trim() !== "";
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** What stops the plan from being read at all; checked before every other rule. */
function shapeProblems(plan) {
  return ["phases", "ends"].flatMap((key) => {
    const list = plan[key];
    if (list === undefined) return [];
    if (!Array.isArray(list)) return [line("plan-not-list", { key })];
    const items = list.flatMap((item, index) => (isRecord(item) ? [] : [line("plan-not-object", { key, index: String(index) })]));
    const routes = key === "phases" ? list.filter((item) => isRecord(item) && item.routes !== undefined && !isRecord(item.routes)).map((item) => line("plan-routes-not-object", { slug: String(item.slug) })) : [];
    return [...items, ...routes];
  });
}

/** Every reason the plan cannot be rendered; its routes are judged once rendered. */
function refusals(plan) {
  const shape = shapeProblems(plan);
  if (shape.length > 0) return shape;
  const phases = plan.phases ?? [];
  const ends = plan.ends ?? [];
  const ids = [...phases.flatMap((phase) => [phase.slug, ...Object.keys(phase.routes ?? {})]), ...ends.map((end) => end.id)];
  const rules = Array.isArray(plan.rules) ? plan.rules : [];
  const texts = [plan.description, plan.argument, plan.title, plan.request, plan.taskFolder, ...rules, ...phases.flatMap((phase) => [phase.title, phase.input]), ...ends.map((end) => end.label)];
  return [
    ...([plan.name, plan.description, plan.argument, plan.title, plan.request].every(isFilled) ? [] : [line("plan-unnamed")]),
    ...(isFilled(plan.name) && !FLOW_NAME.test(plan.name) ? [line("plan-not-kebab", { name: plan.name })] : []),
    ...ids.filter((name) => name && !KEBAB.test(name)).map((name) => line("plan-not-kebab", { name: String(name) })),
    ...(phases.length === 0 ? [line("plan-no-phase")] : []),
    ...phases.flatMap((phase, index) => (phase.slug ? [] : [line("plan-unnamed-phase", { index: String(index) })])),
    ...phases.filter((phase) => !phase.title || !phase.input).map((phase) => line("plan-incomplete-phase", { slug: String(phase.slug) })),
    ...(ids.includes(ENTRY) ? [line("plan-reserved", { id: ENTRY })] : []),
    ...ends.filter((end) => !end.label).map((end) => line("plan-unlabeled-end", { id: String(end.id) })),
    ...(plan.rules === undefined || (Array.isArray(plan.rules) && plan.rules.every(isText)) ? [] : [line("plan-rules-not-text")]),
    ...(plan.taskFolder === undefined || isText(plan.taskFolder) ? [] : [line("plan-task-folder-not-text")]),
    ...texts.filter((text) => typeof text === "string" && UNSAFE_TEXT.test(text)).map((text) => line("plan-unsafe", { text })),
    // A colon breaks the description's frontmatter line.
    ...(typeof plan.description === "string" && plan.description.includes(":") ? [line("plan-colon", { text: plan.description })] : []),
  ];
}

/** What the validator would refuse in the rendered root graph, after the graph row it names, since nothing is written to point at. */
function graphRefusals(text) {
  const lines = text.split("\n");
  const ctx = { text, lines, files: [], view: () => ({ text: "" }) };
  return flowGraph(ctx)
    .filter((hit) => hit.case !== UNWRITTEN_PHASE)
    .map((hit) => `${lines[hit.line - 1].trim()}: ${sentenceOf(hit)}`);
}

const asLines = (rows) => rows.join(`\n${INDENT}`);

function edges({ phases }) {
  const routes = phases.flatMap((phase) => Object.entries(phase.routes).map(([outcome, target]) => `${phase.slug} -->|${outcome}| ${target}`));
  return asLines([`entry --> ${phases[0].slug}`, ...routes]);
}

/** The classDef of each of `names`, the classes `nodes` carry unless given, then a class row per class they carry. */
function classRows(nodes, stops, names) {
  const members = new Map();
  for (const [id, { kind, value }] of nodes) {
    const name = classOf(id, kind, value, stops);
    members.set(name, [...(members.get(name) ?? []), id]);
  }
  const defined = names ?? Object.keys(PALETTE).filter((name) => members.has(name));
  return [...defined.map((name) => `classDef ${name} ${PALETTE[name]}`), ...[...members].map(([name, ids]) => `class ${ids.join(",")} ${name}`)];
}

/** One stage frame per phase, titled as the phase, then the class of every node of the routed root `text`. */
function rootDrawing(text, plan) {
  const frames = plan.phases.flatMap((phase) => [`subgraph ${phase.slug}-stage ["${phase.title}"]`, `  ${phase.slug}`, "end"]);
  return asLines([...frames, ...classRows(readGraph(text, ROOT_KINDS).nodes, stopsOf(readRoot(text)))]);
}

function renderRoot(text, plan) {
  const rules = (plan.rules ?? []).map((rule) => `- ${rule}\n`).join("");
  const declarations = [...plan.phases.map((phase, index) => `${phase.slug}["${phasePath(index, phase.slug)}"]`), ...plan.ends.map((end) => `${end.id}(["${end.label}"])`)];
  const routed = text
    .replace("{{phase and terminal declarations}}", () => asLines(declarations))
    .replace("{{edges}}", () => edges(plan));
  return routed
    .replace(DRAWING_SLOT, () => rootDrawing(routed, plan))
    .replaceAll("{task-folder}", () => plan.taskFolder ?? DEFAULT_TASK_FOLDER)
    .replace("{{name}}", () => plan.name)
    .replace("{{description}}", () => plan.description)
    .replace("{{argument}}", () => plan.argument)
    .replace("{{title}}", () => plan.title)
    .replace("{{accepted request}}", () => plan.request)
    .replace(/^- \{\{rule that holds for every phase, if any\}\}\n/mu, () => rules);
}

/** The phase's classes, then the class of its entry and of each outcome, after the edges the model draws. */
function renderPhase(text, phase, index, root) {
  const nodes = [ENTRY, ...Object.keys(phase.routes)].map((id) => [id, {}]);
  return text
    .replace("{{edges}}", () => asLines(["{{edges}}", ...classRows(nodes, stopsOf(root, phase.slug), PHASE_CLASSES)]))
    .replace("{{NN}}", () => phaseNumber(index))
    .replace("{{phase title}}", () => phase.title)
    .replace("{{input}}", () => phase.input)
    .replace("{{outcome declarations}}", () => asLines(Object.keys(phase.routes).map((outcome) => `${outcome}(["${outcome}"])`)));
}

function skillFiles(plan, rootText, phaseText) {
  const files = new Map([["SKILL.md", renderRoot(rootText, plan)]]);
  const root = readRoot(files.get("SKILL.md"));
  plan.phases.forEach((phase, index) => files.set(phasePath(index, phase.slug), renderPhase(phaseText, phase, index, root)));
  return files;
}

/** Writes only when no file exists, in one call so nothing slips between check and write. */
function createOnly(file, text) {
  try {
    fs.writeFileSync(file, text, { flag: "wx" });
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "EEXIST") return false;
    throw error;
  }
}

function writeSkillFiles(flow, files) {
  for (const [file, text] of files) {
    const full = path.join(flow, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    process.stdout.write(`${worded([line(createOnly(full, text) ? "file-created" : "file-kept", { file: full })])[0]}\n`);
  }
}

/** Always overwrites, so the copy matches the source. */
function copyRuntime(flow) {
  for (const file of RUNTIME_FILES) {
    const full = path.join(flow, file);
    const existed = fs.existsSync(full);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.copyFileSync(path.join(SKILL, file), full);
    process.stdout.write(`${worded([line(existed ? "file-refreshed" : "file-created", { file: full })])[0]}\n`);
  }
}

function refuse(message) {
  process.stderr.write(`${worded([line("scaffold-refused", { reason: message })])[0]}\n`);
  return EXIT_REFUSED;
}

function main(args) {
  if (args.length !== ARGUMENT_COUNT) {
    process.stderr.write(`${worded([line("scaffold-usage")])[0]}\n`);
    return EXIT_USAGE;
  }
  const [planFile, flow] = args;
  let plan;
  let rootText;
  let phaseText;
  try {
    plan = JSON.parse(fs.readFileSync(planFile === STDIN_ARGUMENT ? STDIN : planFile, "utf8")) ?? {};
    rootText = template("flow-template.md", FLOW_SLOTS);
    phaseText = template("phase-template.md", PHASE_SLOTS);
  } catch (error) {
    return refuse(error instanceof Error ? error.message : String(error));
  }
  const found = worded(refusals(plan));
  const files = found.length > 0 ? undefined : skillFiles({ ...plan, ends: plan.ends ?? [], phases: plan.phases.map((phase) => ({ ...phase, routes: phase.routes ?? {} })) }, rootText, phaseText);
  const refused = files ? graphRefusals(files.get("SKILL.md")) : found;
  if (refused.length > 0) return refuse([...worded([line("plan-refused")]), ...refused].join("\n"));
  writeSkillFiles(flow, files);
  copyRuntime(flow);
  return EXIT_WRITTEN;
}

module.exports = { RUNTIME_FILES };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
