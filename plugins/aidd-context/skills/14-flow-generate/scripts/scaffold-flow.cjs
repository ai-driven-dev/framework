#!/usr/bin/env node
// @ts-check
"use strict";
// Usage: node scaffold-flow.cjs <plan.json|-> <flow-folder>; writes the flow's SKILL.md and phase actions, only when missing, and refreshes its runtime copy.
// Plan: {name, description, request, phases: [{slug, title, input, routes: {<outcome>: <phase slug or end id>}}], ends: [{id, label}], rules?: [string]}.
// The first phase is where the entry routes; each phase action gets one terminal per outcome, left for the model to draw its steps and edges.
// Exit 0 written, 1 refused plan or template, 2 usage.
const fs = require("node:fs");
const path = require("node:path");
const { SUCCESS_END } = require("./custom/flow-graph.cjs");

/**
 * @typedef {{ slug: string, title: string, input: string, routes: Record<string, string> }} Phase
 * @typedef {{ id: string, label: string }} End
 * @typedef {{ name: string, description: string, request: string, phases: Phase[], ends: End[], rules?: string[] }} Plan
 */

const EXIT_WRITTEN = 0;
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
const ARGUMENT_COUNT = 2;
const STDIN = 0;
const STDIN_ARGUMENT = "-";
const USAGE = "usage: scaffold-flow.cjs <plan.json|-> <flow-folder> (- reads JSON from stdin)\n";
const ASSETS = path.join(__dirname, "../assets");
const NUMBER_WIDTH = 2;
const INDENT = "  ";
const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const ENTRY = "entry";
/** A character that ends a quoted Mermaid label early, or that the flow validator's node patterns cannot hold. */
const UNSAFE_TEXT = /["\]\n]/u;
const STEPS_SLOT = "{{steps}}";
const FLOW_SLOTS = ["{{name}}", "{{description}}", "{{title}}", "{{accepted request}}", "{{phase and terminal declarations}}", "{{edges}}", "{{shared rule if needed}}"];
const PHASE_SLOTS = ["{{NN}}", "{{phase title}}", "{{input}}", "{{step and outcome declarations}}", "{{edges}}"];
/** The flow runtime, relative to the scripts folder; the one list the sync check reads too. */
const RUNTIME_FILES = ["flow-state.cjs", path.join("custom", "flow-graph.cjs"), "flow-run.cjs", path.join("lib", "state-age.cjs")];

/** @param {unknown} error */
const messageOf = (error) => (error instanceof Error ? error.message : String(error));

/** @param {string} name @param {string[]} slots @param {string} [dir] */
function template(name, slots, dir = ASSETS) {
  const text = fs.readFileSync(path.join(dir, name), "utf8").replace(/\r\n?/gu, "\n");
  const missing = slots.filter((slot) => !text.includes(slot));
  if (missing.length > 0) throw new Error(`${name} lacks the slot ${missing.join(", ")}`);
  return text;
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** @param {unknown} name */
const isKebab = (name) => typeof name === "string" && KEBAB.test(name);

/** What stops the plan from being read at all; checked before every other rule. @param {Record<string, unknown>} plan */
function shapeProblems(plan) {
  return ["phases", "ends"].flatMap((key) => {
    const list = plan[key];
    if (list === undefined) return [];
    if (!Array.isArray(list)) return [`${key}: give a list`];
    const items = list.flatMap((item, index) => (isRecord(item) ? [] : [`${key}[${index}]: give an object`]));
    const routes = key === "phases" ? list.filter((item) => isRecord(item) && item.routes !== undefined && !isRecord(item.routes)).map((item) => `${item.slug}: give routes as an object`) : [];
    return [...items, ...routes];
  });
}

/** @param {Partial<Plan>} plan */
function missingFields(plan) {
  return plan.name && plan.description && plan.request ? [] : ["give the plan a name, a description and a request"];
}

/** @param {Partial<Plan>} plan */
function notKebab(plan) {
  const names = [plan.name, ...(plan.phases ?? []).flatMap((phase) => [phase.slug, ...Object.keys(phase.routes ?? {})]), ...(plan.ends ?? []).map((end) => end.id)];
  return names.filter((name) => name && !isKebab(name)).map((name) => `${name}: write it in kebab-case`);
}

/** @param {Phase[]} phases @param {End[]} ends */
function routeProblems(phases, ends) {
  const known = new Set([...phases.map((phase) => phase.slug), ...ends.map((end) => end.id)]);
  return phases.flatMap((phase) => {
    const targets = Object.entries(phase.routes ?? {});
    const missing = targets.filter(([, target]) => !known.has(target)).map(([, target]) => `${phase.slug}: no phase or end is named ${target}`);
    return targets.length === 0 ? [`${phase.slug}: give it a route`] : missing;
  });
}

/** @param {Phase[]} phases @param {End[]} ends */
function unreachedEnds(phases, ends) {
  const reached = new Set(phases.flatMap((phase) => Object.values(phase.routes ?? {})));
  return ends.filter((end) => !reached.has(end.id)).map((end) => `${end.id}: no route reaches it`);
}

/** @param {Phase[]} phases */
function unnamedPhases(phases) {
  return phases.flatMap((phase, index) => (phase.slug ? [] : [`phases[${index}]: give it a slug`]));
}

/** @param {Phase[]} phases */
function incompletePhases(phases) {
  return phases.filter((phase) => !phase.title || !phase.input).map((phase) => `${phase.slug}: give it a title and an input`);
}

/** @param {Phase[]} phases @param {End[]} ends */
function repeatedIds(phases, ends) {
  const ids = [...phases.map((phase) => phase.slug), ...ends.map((end) => end.id)];
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))].map((id) => `${id}: use each phase slug and end id once`);
}

/** @param {Phase[]} phases @param {End[]} ends */
function reservedIds(phases, ends) {
  const ids = [...phases.flatMap((phase) => [phase.slug, ...Object.keys(phase.routes ?? {})]), ...ends.map((end) => end.id)];
  return ids.includes(ENTRY) ? [`${ENTRY}: reserved for the start of the flow`] : [];
}

/** The runtime proves calls only on the route to `done`, so the plan must name it. @param {End[]} ends */
function missingSuccessEnd(ends) {
  return ends.some((end) => end.id === SUCCESS_END) ? [] : ["give the success route the end id done"];
}

/** @param {End[]} ends */
function unlabeledEnds(ends) {
  return ends.filter((end) => !end.label).map((end) => `${end.id}: give it a label`);
}

/** A colon breaks the description's frontmatter line. @param {Partial<Plan>} plan */
function colonDescription(plan) {
  return typeof plan.description === "string" && plan.description.includes(":") ? [`${plan.description}: write it without a colon`] : [];
}

/** @param {Partial<Plan>} plan */
function unsafeTexts(plan) {
  const texts = [plan.description, plan.request, ...(plan.phases ?? []).flatMap((phase) => [phase.title, phase.input]), ...(plan.ends ?? []).map((end) => end.label)];
  return texts.filter((text) => typeof text === "string" && UNSAFE_TEXT.test(text)).map((text) => `${text}: write it without " or ]`);
}

/** @param {Phase[]} phases */
function unreachedPhases(phases) {
  if (phases.length === 0) return [];
  const reached = new Set([phases[0].slug]);
  for (const slug of reached) {
    for (const target of Object.values(phases.find((phase) => phase.slug === slug)?.routes ?? {})) reached.add(target);
  }
  return phases.filter((phase) => !reached.has(phase.slug)).map((phase) => `${phase.slug}: no route reaches it from ${phases[0].slug}`);
}

/** Every reason the plan cannot be written, one per line. @param {Partial<Plan>} plan */
function refusals(plan) {
  const shape = shapeProblems(plan);
  if (shape.length > 0) return shape;
  const phases = plan.phases ?? [];
  const ends = plan.ends ?? [];
  return [
    ...missingFields(plan),
    ...notKebab(plan),
    ...(phases.length === 0 ? ["give the plan at least one phase"] : []),
    ...unnamedPhases(phases),
    ...incompletePhases(phases),
    ...routeProblems(phases, ends),
    ...unreachedEnds(phases, ends),
    ...unreachedPhases(phases),
    ...repeatedIds(phases, ends),
    ...reservedIds(phases, ends),
    ...unlabeledEnds(ends),
    ...missingSuccessEnd(ends),
    ...unsafeTexts(plan),
    ...colonDescription(plan),
  ];
}

/** @param {number} index */
const number = (index) => String(index + 1).padStart(NUMBER_WIDTH, "0");

/** @param {Phase[]} phases @param {number} index */
const phaseFile = (phases, index) => `${number(index)}-${phases[index].slug}.md`;

/** Mermaid rows ready to fill a slot already indented. @param {string[]} rows */
const asLines = (rows) => rows.join(`\n${INDENT}`);

/** @param {string} name */
const titleOf = (name) => {
  const words = name.replaceAll("-", " ");
  return words[0].toUpperCase() + words.slice(1);
};

/** @param {Plan} plan */
function declarations({ phases, ends }) {
  return asLines([...phases.map((phase, index) => `${phase.slug}["actions/${phaseFile(phases, index)}"]`), ...ends.map((end) => `${end.id}(["${end.label}"])`)]);
}

/** @param {Plan} plan */
function edges({ phases }) {
  const routes = phases.flatMap((phase) => Object.entries(phase.routes).map(([outcome, target]) => `${phase.slug} -->|${outcome}| ${target}`));
  return asLines([`entry --> ${phases[0].slug}`, ...routes]);
}

/** @param {string} text @param {Plan} plan */
function renderRoot(text, plan) {
  const rules = (plan.rules ?? []).map((rule) => `- ${rule}\n`).join("");
  return text
    .replace("{{name}}", () => plan.name)
    .replace("{{description}}", () => plan.description)
    .replace("{{title}}", () => titleOf(plan.name))
    .replace("{{accepted request}}", () => plan.request)
    .replace("{{phase and terminal declarations}}", () => declarations(plan))
    .replace("{{edges}}", () => edges(plan))
    .replace(/^- \{\{shared rule if needed\}\}\n/mu, () => rules)
    .replace(/\n+> Fill .*\n?$/u, "\n");
}

/** @param {string} text @param {Phase} phase @param {number} index */
function renderPhase(text, phase, index) {
  const outcomes = Object.keys(phase.routes).map((outcome) => `${outcome}([${outcome}])`);
  return text
    .replace("{{NN}}", () => number(index))
    .replace("{{phase title}}", () => phase.title)
    .replace("{{input}}", () => phase.input)
    .replace("{{step and outcome declarations}}", () => asLines([STEPS_SLOT, ...outcomes]));
}

/** The skill files of the plan, by path under the flow folder. @param {Plan} plan @param {string} rootText @param {string} phaseText */
function skillFiles(plan, rootText, phaseText) {
  const files = new Map([["SKILL.md", renderRoot(rootText, plan)]]);
  plan.phases.forEach((phase, index) => files.set(path.join("actions", phaseFile(plan.phases, index)), renderPhase(phaseText, phase, index)));
  return files;
}

/** Writes only when no file exists, in one call so nothing slips between check and write. @param {string} file @param {string} text */
function createOnly(file, text) {
  try {
    fs.writeFileSync(file, text, { flag: "wx" });
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "EEXIST") return false;
    throw error;
  }
}

/** @param {string} flow @param {Map<string, string>} files */
function writeSkillFiles(flow, files) {
  for (const [file, text] of files) {
    const full = path.join(flow, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    process.stdout.write(`${createOnly(full, text) ? "created" : "kept"} ${full}\n`);
  }
}

/** Always overwrites, so the copy matches the source. @param {string} flow */
function copyRuntime(flow) {
  for (const file of RUNTIME_FILES) {
    const full = path.join(flow, "scripts", file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.copyFileSync(path.join(__dirname, file), full);
    process.stdout.write(`copied ${full}\n`);
  }
}

/** @param {string} message */
function refuse(message) {
  process.stderr.write(`scaffold-flow: ${message}\n`);
  return EXIT_REFUSED;
}

/** @param {string[]} args */
function main(args) {
  if (args.length !== ARGUMENT_COUNT) {
    process.stderr.write(USAGE);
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
    return refuse(messageOf(error));
  }
  const found = refusals(plan);
  if (found.length > 0) return refuse(`the plan cannot be written\n${found.join("\n")}`);
  writeSkillFiles(flow, skillFiles(plan, rootText, phaseText));
  copyRuntime(flow);
  return EXIT_WRITTEN;
}

module.exports = { RUNTIME_FILES, template };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
