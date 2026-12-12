#!/usr/bin/env node
// @ts-check
"use strict";
// Usage: node scaffold-flow.cjs <plan.json|-> <flow-folder>; writes the flow's SKILL.md and phase actions, only when missing, and refreshes its runtime copy.
// Plan: {name, description, request, phases: [{slug, title, input, routes: {<outcome>: <phase slug or end id>}}], ends: [{id, label}], rules?: [string], taskFolder?: string}.
// The first phase is where the entry routes; each phase action gets one terminal per outcome, left for the model to draw its steps and edges.
// Exit 0 written, 1 refused plan or template, 2 usage.
const fs = require("node:fs");
const path = require("node:path");
const { CONTRACT_COPY, sentenceOfCheck } = require("./flow-state.cjs");
const { PALETTE, SUCCESS_END, classOf } = require("./custom/flow-graph.cjs");
const { fill } = require("./lib/message.cjs");

/**
 * @typedef {{ slug: string, title: string, input: string, routes: Record<string, string> }} Phase
 * @typedef {{ id: string, label: string }} End
 * @typedef {{ name: string, description: string, request: string, phases: Phase[], ends: End[], rules?: string[], taskFolder?: string }} Plan
 * @typedef {{ case: string, values?: Record<string, string> }} Line A reason the plan is refused, as a case of the contract's messages.
 */

const EXIT_WRITTEN = 0;
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
const ARGUMENT_COUNT = 2;
const STDIN = 0;
const STDIN_ARGUMENT = "-";
const ASSETS = path.join(__dirname, "../assets");
const NUMBER_WIDTH = 2;
const INDENT = "  ";
const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const ENTRY = "entry";
/** A character that ends a quoted Mermaid label early, or that the flow validator's node patterns cannot hold. */
const UNSAFE_TEXT = /["\]\n]/u;
const STEPS_SLOT = "{{steps}}";
const STEP_CLASSES_SLOT = "{{step classes}}";
/** Where a flow keeps its task folder unless its plan says otherwise. */
const DEFAULT_TASK_FOLDER = "aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_<slug>/";
const FLOW_SLOTS = ["{{name}}", "{{description}}", "{{title}}", "{{accepted request}}", "{{phase and terminal declarations}}", "{{edges}}", "{{classes}}", "{{shared rule if needed}}"];
const PHASE_SLOTS = ["{{NN}}", "{{phase title}}", "{{input}}", "{{step declarations}}", "{{outcome declarations}}", "{{edges}}", "{{classes}}"];
/** The widest line of a label, in characters, before it breaks at a word. */
const LABEL_WIDTH = 32;
const LINE_BREAK = "<br/>";
/** The classes a phase may need: the model draws its steps after the scaffold. */
const PHASE_CLASSES = ["input", "step", "skill", "agent", "wait", "success", "stop"];
/** The kind the flow validator gives a root phase node. */
const PHASE_KIND = "phase";
/** This skill's contract, which the runtime copy carries as CONTRACT_COPY. */
const CONTRACT = "contract.json";
/** The contract checks the rendered root graph must pass before it is written, by name under custom/: its routes, then what the runtime needs to run it. */
const GRAPH_CHECKS = ["flow-graph", "success-end", "phase-stop"];
/** The graph check's finding for a phase action not written yet, which the scaffold writes beside the root. */
const UNWRITTEN_PHASE = "missing-phase";
/** The flow runtime, by its path under a flow's scripts folder; the one list the sync check reads too. */
const RUNTIME_FILES = ["flow-state.cjs", path.join("custom", "flow-graph.cjs"), "flow-run.cjs", path.join("lib", "message.cjs"), path.join("lib", "hook-state.cjs"), CONTRACT_COPY];
/** Where a runtime file comes from under this scripts folder: the contract only travels under another name. @param {string} file */
const runtimeSource = (file) => (file === CONTRACT_COPY ? CONTRACT : file);

/** @param {unknown} error */
const messageOf = (error) => (error instanceof Error ? error.message : String(error));

/** @param {string} name @param {string[]} slots @param {string} [dir] */
function template(name, slots, dir = ASSETS) {
  const text = fs.readFileSync(path.join(dir, name), "utf8").replace(/\r\n?/gu, "\n");
  const missing = slots.filter((slot) => !text.includes(slot));
  if (missing.length > 0) throw new Error(worded([line("template-slot-missing", { template: name, slots: missing.join(", ") })])[0]);
  return text;
}

/** @param {string} name @param {Record<string, string>} [values] @returns {Line} */
const line = (name, values) => ({ case: name, values });

/** The sentence of each line, as this skill's contract words it. @param {Line[]} lines */
function worded(lines) {
  /** @type {Record<string, string>} */
  const words = JSON.parse(fs.readFileSync(path.join(__dirname, CONTRACT), "utf8")).messages;
  return lines.map(({ case: name, values }) => fill(words[name], values ?? {}));
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** @param {unknown} name */
const isKebab = (name) => typeof name === "string" && KEBAB.test(name);

/** What stops the plan from being read at all; checked before every other rule. @param {Record<string, unknown>} plan @returns {Line[]} */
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

/** @param {Partial<Plan>} plan */
function missingFields(plan) {
  return plan.name && plan.description && plan.request ? [] : [line("plan-unnamed")];
}

/** @param {Partial<Plan>} plan */
function notKebab(plan) {
  const names = [plan.name, ...(plan.phases ?? []).flatMap((phase) => [phase.slug, ...Object.keys(phase.routes ?? {})]), ...(plan.ends ?? []).map((end) => end.id)];
  return names.filter((name) => name && !isKebab(name)).map((name) => line("plan-not-kebab", { name: String(name) }));
}

/** @param {Phase[]} phases */
function unnamedPhases(phases) {
  return phases.flatMap((phase, index) => (phase.slug ? [] : [line("plan-unnamed-phase", { index: String(index) })]));
}

/** @param {Phase[]} phases */
function incompletePhases(phases) {
  return phases.filter((phase) => !phase.title || !phase.input).map((phase) => line("plan-incomplete-phase", { slug: String(phase.slug) }));
}

/** @param {Phase[]} phases @param {End[]} ends */
function reservedIds(phases, ends) {
  const ids = [...phases.flatMap((phase) => [phase.slug, ...Object.keys(phase.routes ?? {})]), ...ends.map((end) => end.id)];
  return ids.includes(ENTRY) ? [line("plan-reserved", { id: ENTRY })] : [];
}

/** @param {End[]} ends */
function unlabeledEnds(ends) {
  return ends.filter((end) => !end.label).map((end) => line("plan-unlabeled-end", { id: String(end.id) }));
}

/** A colon breaks the description's frontmatter line. @param {Partial<Plan>} plan */
function colonDescription(plan) {
  return typeof plan.description === "string" && plan.description.includes(":") ? [line("plan-colon", { text: plan.description })] : [];
}

/** @param {Partial<Plan>} plan */
function unsafeTexts(plan) {
  const texts = [plan.description, plan.request, ...(plan.phases ?? []).flatMap((phase) => [phase.title, phase.input]), ...(plan.ends ?? []).map((end) => end.label)];
  return texts.filter((text) => typeof text === "string" && UNSAFE_TEXT.test(text)).map((text) => line("plan-unsafe", { text: String(text) }));
}

/** Every reason the plan cannot be rendered; its routes are judged once rendered. @param {Partial<Plan>} plan @returns {Line[]} */
function refusals(plan) {
  const shape = shapeProblems(plan);
  if (shape.length > 0) return shape;
  const phases = plan.phases ?? [];
  const ends = plan.ends ?? [];
  return [
    ...missingFields(plan),
    ...notKebab(plan),
    ...(phases.length === 0 ? [line("plan-no-phase")] : []),
    ...unnamedPhases(phases),
    ...incompletePhases(phases),
    ...reservedIds(phases, ends),
    ...unlabeledEnds(ends),
    ...unsafeTexts(plan),
    ...colonDescription(plan),
  ];
}

/**
 * What the validator and the runtime would refuse in the rendered root graph, as the contract words it, after the
 * graph row it names, since nothing is written to point at.
 * @param {string} text
 */
function graphRefusals(text) {
  const lines = text.split("\n");
  const ctx = { text, lines, files: [], view: () => ({ text: "" }) };
  return GRAPH_CHECKS.flatMap((check) =>
    require(`./custom/${check}.cjs`)(ctx)
      .filter((/** @type {{ case?: string }} */ hit) => hit.case !== UNWRITTEN_PHASE)
      .map((/** @type {{ line: number, values?: Record<string, string> }} */ hit) => {
        const sentence = sentenceOfCheck(path.join(__dirname, CONTRACT), check, hit);
        const row = lines[hit.line - 1].trim();
        return row.startsWith("```") ? sentence : `${row}: ${sentence}`;
      })
  );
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

/** The label broken at word boundaries into lines of at most LABEL_WIDTH characters, a longer word on its own line. @param {string} text */
function wrapLabel(text) {
  /** @type {string[]} */
  const lines = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= LABEL_WIDTH) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.join(LINE_BREAK);
}

/** The classDef of each class, then the nodes carrying it. @param {string[]} names @param {Map<string, string[]>} members */
function classRows(names, members) {
  return [...names.map((name) => `classDef ${name} ${PALETTE[name]}`), ...[...members].map(([name, ids]) => `class ${ids.join(",")} ${name}`)];
}

/** The ends of the plan that stop the run: every one but the success end. @param {Plan} plan */
const stopEnds = ({ ends }) => new Set(ends.map(({ id }) => id).filter((id) => id !== SUCCESS_END));

/** The nodes of each class, in the order the nodes come. @param {[string, string | undefined][]} nodes id and kind pairs @param {Set<string>} stops the ends that stop the run */
function membersOf(nodes, stops) {
  /** @type {Map<string, string[]>} */
  const members = new Map();
  for (const [id, kind] of nodes) {
    const name = classOf(id, kind, stops);
    members.set(name, [...(members.get(name) ?? []), id]);
  }
  return members;
}

/** @param {Plan} plan */
function declarations({ phases, ends }) {
  return asLines([...phases.map((phase, index) => `${phase.slug}["actions/${phaseFile(phases, index)}"]`), ...ends.map((end) => `${end.id}(["${wrapLabel(end.label)}"])`)]);
}

/** @param {Plan} plan */
function rootClasses(plan) {
  const { phases, ends } = plan;
  /** @type {[string, string | undefined][]} */
  const nodes = [[ENTRY, undefined], ...phases.map((phase) => /** @type {[string, string]} */ ([phase.slug, PHASE_KIND])), ...ends.map((end) => /** @type {[string, undefined]} */ ([end.id, undefined]))];
  const members = membersOf(nodes, stopEnds(plan));
  return asLines(classRows([...members.keys()], members));
}

/** The classes of a phase's entry and outcomes, then the slot for the steps the model draws. @param {Phase} phase @param {Set<string>} stops the ends that stop the run */
function phaseClasses(phase, stops) {
  /** @type {[string, undefined][]} */
  const nodes = [[ENTRY, undefined], ...Object.keys(phase.routes).map((outcome) => /** @type {[string, undefined]} */ ([outcome, undefined]))];
  const stopping = new Set(Object.keys(phase.routes).filter((outcome) => stops.has(phase.routes[outcome])));
  return asLines([...classRows(PHASE_CLASSES, membersOf(nodes, stopping)), STEP_CLASSES_SLOT]);
}

/** @param {Plan} plan */
function edges(plan) {
  const { phases } = plan;
  const stops = stopEnds(plan);
  /** A route into a stop end is dotted. @param {string} target */
  const arrow = (target) => (stops.has(target) ? "-.->" : "-->");
  const routes = phases.flatMap((phase) => Object.entries(phase.routes).map(([outcome, target]) => `${phase.slug} ${arrow(target)}|${outcome}| ${target}`));
  return asLines([`entry --> ${phases[0].slug}`, ...routes]);
}

/** @param {string} text @param {Plan} plan */
function renderRoot(text, plan) {
  const rules = (plan.rules ?? []).map((rule) => `- ${rule}\n`).join("");
  return text
    .replaceAll("{task-folder}", () => plan.taskFolder ?? DEFAULT_TASK_FOLDER)
    .replace("{{name}}", () => plan.name)
    .replace("{{description}}", () => plan.description)
    .replace("{{title}}", () => titleOf(plan.name))
    .replace("{{accepted request}}", () => wrapLabel(plan.request))
    .replace("{{phase and terminal declarations}}", () => declarations(plan))
    .replace("{{edges}}", () => edges(plan))
    .replace("{{classes}}", () => rootClasses(plan))
    .replace(/^- \{\{shared rule if needed\}\}\n/mu, () => rules);
}

/** @param {string} text @param {Phase} phase @param {number} index @param {Set<string>} stops the ends that stop the run */
function renderPhase(text, phase, index, stops) {
  const outcomes = Object.keys(phase.routes).map((outcome) => `${outcome}([${outcome}])`);
  return text
    .replace("{{NN}}", () => number(index))
    .replace("{{phase title}}", () => phase.title)
    .replace("{{input}}", () => wrapLabel(phase.input))
    .replace("{{step declarations}}", () => STEPS_SLOT)
    .replace("{{outcome declarations}}", () => asLines(outcomes))
    .replace("{{classes}}", () => phaseClasses(phase, stops));
}

/** The skill files of the plan, by path under the flow folder. @param {Plan} plan @param {string} rootText @param {string} phaseText */
function skillFiles(plan, rootText, phaseText) {
  const files = new Map([["SKILL.md", renderRoot(rootText, plan)]]);
  plan.phases.forEach((phase, index) => files.set(path.join("actions", phaseFile(plan.phases, index)), renderPhase(phaseText, phase, index, stopEnds(plan))));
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
    process.stdout.write(`${worded([line(createOnly(full, text) ? "file-created" : "file-kept", { file: full })])[0]}\n`);
  }
}

/** Always overwrites, so the copy matches the source. @param {string} flow */
function copyRuntime(flow) {
  for (const file of RUNTIME_FILES) {
    const full = path.join(flow, "scripts", file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.copyFileSync(path.join(__dirname, runtimeSource(file)), full);
    process.stdout.write(`${worded([line("file-copied", { file: full })])[0]}\n`);
  }
}

/** @param {string} message */
function refuse(message) {
  process.stderr.write(`${worded([line("scaffold-refused", { reason: message })])[0]}\n`);
  return EXIT_REFUSED;
}

/** @param {string[]} args */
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
    return refuse(messageOf(error));
  }
  const found = worded(refusals(plan));
  const files = found.length > 0 ? undefined : skillFiles({ ...plan, phases: plan.phases.map((phase) => ({ ...phase, routes: phase.routes ?? {} })) }, rootText, phaseText);
  const refused = files ? graphRefusals(/** @type {string} */ (files.get("SKILL.md"))) : found;
  if (refused.length > 0) return refuse([...worded([line("plan-refused")]), ...refused].join("\n"));
  writeSkillFiles(flow, /** @type {Map<string, string>} */ (files));
  copyRuntime(flow);
  return EXIT_WRITTEN;
}

module.exports = { RUNTIME_FILES, LABEL_WIDTH, runtimeSource, template, wrapLabel };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
