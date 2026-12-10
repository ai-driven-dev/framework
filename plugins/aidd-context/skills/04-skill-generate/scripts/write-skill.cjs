#!/usr/bin/env node
"use strict";
// Usage: node write-skill.cjs --project <abs dir> --tools <ids> --input <request.json|-> [--plan] [--force]
// Request: {"name", "source": <project-relative folder of the written skill>, "nativeOptions"?: {<tool>: {<field>: <value>}}}.
// Publishes the skill the model wrote once, at `source`, to each target root: every file copied, and SKILL.md
// with the source's name and description, then that host's own fields. A host the request leaves out keeps the
// fields its copy already has; `{}` clears them. Copies only text files, and never deletes a file a copy holds.
// Exit 0 ok, 1 refusal, 2 usage error, 3 filesystem error, 4 writer bug. Prints one JSON object on stdout.
const fs = require("node:fs");
const path = require("node:path");
const { parseOptions, requireOptions, refuse, runWriter } = require("./lib/cli.cjs");
const { realProject, assertNoSymlink, readOrNull, readJsonInput } = require("./lib/project-files.cjs");
const { IDENTITY_FIELDS, isKebabCase, isObject, selectTools } = require("./lib/request-fields.cjs");
const { validateNativeOptions, nativeFieldsOf } = require("./lib/native-options.cjs");
const { nativeYamlField } = require("./lib/yaml.cjs");
const { planFile, applyChanges } = require("./lib/file-changes.cjs");
const { check, loadContract, format } = require("./lib/engine.cjs");
const { frontmatter } = require("./lib/markdown.cjs");

const OPTIONS = { flags: ["--plan", "--force"], values: ["--project", "--tools", "--input"] };
const ROUTER = "SKILL.md";
const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/u;
const FIELD_START = /^[^\s#]/u;
const IDENTITY_LINE = /^(name|description):/u;

// Each host's skill roots, the default first; an existing skill stays at the root that holds it.
// Codex reads only name and description from SKILL.md: https://learn.chatgpt.com/docs/build-skills
const HOSTS = {
  claude: { roots: [".claude/skills"] },
  cursor: { roots: [".cursor/skills"] },
  copilot: { roots: [".github/skills"] },
  antigravity: { roots: [".agents/skills", ".agent/skills"] },
  codex: { roots: [".agents/skills", ".codex/skills"], unsupported: "skills take no native field on this host." },
  kimi: { roots: [".agents/skills", ".kimi-code/skills"] },
  opencode: { roots: [".opencode/skills"] },
  kilo: { roots: [".kilo/skills"] },
  kiro: { roots: [".kiro/skills"] },
};

// ---------- request ----------

function readSource(project, request) {
  if (!isKebabCase(request.name)) refuse("Skill name must be kebab-case.");
  const source = path.resolve(project, typeof request.source === "string" ? request.source : "");
  if (!source.startsWith(`${project}${path.sep}`) || !fs.existsSync(path.join(source, ROUTER))) refuse(`source must be a project folder holding ${ROUTER}.`);
  const relative = path.relative(project, source).split(path.sep).join("/");
  assertNoSymlink(project, relative);
  const findings = check(loadContract(path.join(__dirname, "contract.json")), source);
  if (findings.length) refuse(`The source breaks the skill contract; fix it, then publish again:\n${findings.map(format).join("\n")}`);
  const entries = fs.readdirSync(source, { recursive: true }).sort().map((file) => ({ file, stat: fs.lstatSync(path.join(source, file)) }));
  if (entries.some((entry) => entry.stat.isSymbolicLink())) refuse(`Symlink inside ${relative}.`);
  const files = new Map(entries.filter((entry) => entry.stat.isFile()).map(({ file }) => [file.split(path.sep).join("/"), readOrNull(path.join(source, file))]));
  if (frontmatter(files.get(ROUTER)).fields.name !== request.name) refuse(`${relative}/${ROUTER} must be named ${request.name}.`);
  return { relative, files };
}

/** The frontmatter of a Markdown file as one entry per field, a field's indented lines included. */
function frontmatterFields(text) {
  const lines = FRONTMATTER.exec(text ?? "")?.[1].split("\n") ?? [];
  return lines.reduce((fields, line) => (FIELD_START.test(line) || !fields.length ? [...fields, line] : [...fields.slice(0, -1), `${fields.at(-1)}\n${line}`]), []);
}

// ---------- rendering ----------

/** Where each selected tool's copy goes, and the tools that share it. */
function targetsOf(project, name, tools) {
  const targets = new Map();
  for (const tool of tools) {
    const { roots } = HOSTS[tool];
    const root = roots.find((candidate) => fs.existsSync(path.join(project, candidate, name, ROUTER))) ?? roots[0];
    const dir = `${root}/${name}`;
    targets.set(dir, [...(targets.get(dir) ?? []), tool]);
  }
  return targets;
}

/** The host fields of a copy: the request's for its tools, else those the copy already has. */
function hostFields(project, dir, tools, request) {
  const given = tools.filter((tool) => request.nativeOptions?.[tool] !== undefined).map((tool) => JSON.stringify(nativeFieldsOf(request, tool)));
  if (new Set(given).size > 1) refuse(`${tools.join(", ")} share ${dir}: give them the same native options.`);
  if (given.length) return JSON.parse(given[0]).map(nativeYamlField);
  return frontmatterFields(readOrNull(path.join(project, dir, ROUTER))).filter((field) => !IDENTITY_LINE.test(field));
}

function renderRouter(sourceText, fields) {
  const identity = frontmatterFields(sourceText).filter((field) => IDENTITY_LINE.test(field));
  return sourceText.replace(FRONTMATTER, () => `---\n${[...identity, ...fields].join("\n")}\n---\n`);
}

// ---------- command line ----------

function main(argv) {
  const options = parseOptions(argv, OPTIONS);
  requireOptions(options, OPTIONS.values);
  const project = realProject(options["--project"]);
  const tools = selectTools(options["--tools"].split(","), Object.keys(HOSTS));
  const request = readJsonInput(options["--input"]);
  if (!isObject(request)) refuse("The request must be a JSON object.");
  validateNativeOptions(request.nativeOptions, tools, (tool) => ({ reserved: IDENTITY_FIELDS, unsupported: HOSTS[tool].unsupported }));
  const source = readSource(project, request);
  const plan = [...targetsOf(project, request.name, tools)].flatMap(([dir, sharing]) => {
    const router = renderRouter(source.files.get(ROUTER), hostFields(project, dir, sharing, request));
    return [...source.files].map(([file, text]) => planFile(project, `${dir}/${file}`, file === ROUTER ? router : text));
  });
  // The source is the model's own work of this run: setting its host fields overwrites nothing approved.
  const overwritesOnlySource = plan.every((file) => file.operation !== "update" || file.path.startsWith(`${source.relative}/`));
  if (!options["--plan"]) applyChanges(project, plan, options["--force"] || overwritesOnlySource);
  return { files: plan.map((file) => ({ path: file.path, operation: file.operation })) };
}

if (require.main === module) runWriter(main, Object.keys(HOSTS));
