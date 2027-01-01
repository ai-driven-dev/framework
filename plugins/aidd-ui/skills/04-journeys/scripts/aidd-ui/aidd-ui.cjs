#!/usr/bin/env node
// The design system engine every skill and the hook call; `node aidd-ui.cjs help` lists commands.
const fs = require("node:fs");
const path = require("node:path");
const { Refusal, load, required, unreadable, walk, relative, UI_DIR, SHOWCASE_DIR, DRAFTS_DIR, WARNING, ERROR, ENGINE_REF } = require("./lib/project.cjs");
const { placed } = require("./lib/model.cjs");
const { formatFindings } = require("./lib/common-rules.cjs");
const records = require("./lib/records.cjs");
const history = require("./lib/history.cjs");
const tokens = require("./lib/tokens.cjs");
const { writeResolver } = require("./lib/resolver.cjs");
const renders = require("./lib/renders.cjs");
const code = require("./lib/code.cjs");
const design = require("./lib/design.cjs");
const { usages } = require("./lib/graph.cjs");
const extraction = require("./lib/extract.cjs");
const drafts = require("./lib/drafts.cjs");
const { showcaseOf, languageOf } = require("./lib/showcase.cjs");
const { leftToJudge } = require("./lib/steps.cjs");
const { bump, publish, validate: validateElements } = require("./lib/bump.cjs");
const { HELP, commandList, helpText } = require("./lib/help.cjs");
const { ROOT_FLAG, FORCE_FLAG, TASK_FLAG, CHANGE_FLAG, BREAKING_FLAG, CREATED_FLAG, REMOVED_FLAG, LANG_FLAG, TIMEOUT_FLAG, ONLY_FLAG, VALIDATE_USAGE, IMPACT_USAGE, EXTRACT_USAGE, BUMP_USAGE, PUBLISH_USAGE, KEEP_USAGE, REVIEW_USAGE, LOOK_USAGE, COMPARE_USAGE, HANDOFF_USAGE, SHOWCASE_USAGE, HELP_USAGE } = require("./lib/cli.cjs");
const { handoff } = require("./lib/handoff.cjs");
const { review } = require("./lib/review.cjs");
const { look } = require("./lib/look.cjs");
const { compare } = require("./lib/compare.cjs");

const CHECKS = { records, history, tokens, renders, code, design, extraction };
const VERDICT_VALID = "VALID";
const EXIT_VALID = 0;
const EXIT_INVALID = 1;
const EXIT_USAGE = 2;
const EXIT_REFUSED = 2; // a request declined before anything is written
const PLUGIN = "aidd-ui";
const TOKENS_RULE = "T10";
// A message that opens with the line it is about; the line moves to the file.
const LINE_PREFIX = /^line (\d+): /;

/** A check that throws is one problem naming it, so the others still speak. */
function problemsOf(project, checks = CHECKS) {
  const otherFormat = records.formatProblem(project);
  if (otherFormat) return [otherFormat];
  return [
    ...Object.entries(checks).flatMap(([name, check]) => {
      try {
        return check.check(project);
      } catch (error) {
        return [{ rule: "U2", severity: ERROR, file: UI_DIR, message: `check "${name}" failed: ${error.message}`, fix: `fix the input the error names, then run node ${ENGINE_REF} validate`, excerpt: name }];
      }
    }),
    ...unreadable(project),
  ];
}

/** Whether a problem blocks: anything a rule does not call a warning. */
const isError = (problem) => problem.severity !== WARNING;

function findingOf(problem) {
  const [, line] = problem.message.match(LINE_PREFIX) ?? [];
  const { file, rule, fix, excerpt, message } = problem;
  return { file, ...(line ? { line: Number(line) } : {}), rule, ...(excerpt === undefined ? {} : { excerpt }), fix, message: line ? message.replace(LINE_PREFIX, "") : message };
}

/** The problems as the formatter's `errors` and `warnings`. */
function findingsOf(problems) {
  return { errors: problems.filter(isError).map(findingOf), warnings: problems.filter((problem) => !isError(problem)).map(findingOf) };
}

/** Every problem through the shared formatter, the file relative to the project root. */
const formatAll = (problems) => formatFindings(PLUGIN, findingsOf(problems));

/** Whether a file sits in one of the folders of `aidd_docs/ui/` a run writes, `.` for all of it. */
const inScope = (scope, file) => scope.map((folder) => path.posix.join(UI_DIR, folder)).some((base) => file === base || file.startsWith(`${base}/`));

/** A token change breaks the validations it reaches, wherever they are: a scope with the tokens owns them. */
const ownedBy = (scope, project) => (problem) => inScope(scope, problem.file) || (problem.rule === history.STALE_VALIDATION && inScope(scope, project.tokensFile));

function validate(args) {
  const { values, rest, error } = parse(args, { options: [ONLY_FLAG] });
  if (error || rest.length > 1) {
    console.error(`usage: ${VALIDATE_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    const project = required(rest[0] ?? process.cwd());
    const all = problemsOf(project);
    const scope = values[ONLY_FLAG]?.split(",").filter(Boolean);
    const problems = scope ? all.filter(ownedBy(scope, project)) : all;
    console.log(problems.length ? formatAll(problems) : VERDICT_VALID);
    const left = all.length - problems.length;
    if (scope && left) console.log(`${PLUGIN}: ${left} problem${left === 1 ? "" : "s"} outside ${scope.join(", ")}, left to others`);
    return problems.some(isError) ? EXIT_INVALID : EXIT_VALID;
  });
}

/** A token error, or a composite token with no raw CSS, leaves the stylesheet untouched. */
function generateTokens([root = process.cwd()]) {
  return refusing(() => {
    writeResolver(required(root));
    const project = load(root); // read again: the checks below read the Resolver just written
    const blocked = tokens.blockers(project);
    const { css, problems } = blocked.length ? { css: null, problems: blocked } : tokens.generate(project);
    const ruled = problems.map((problem) => ({ rule: TOKENS_RULE, ...problem }));
    if (css === null) {
      console.log(formatAll(ruled));
      return EXIT_INVALID;
    }
    const file = tokens.cssFileOf(project);
    fs.writeFileSync(path.join(root, file), css);
    console.log(file);
    return EXIT_VALID;
  });
}

/** An option last on the line has no value: `error` names it. */
function parse(args, { options = [], flags = [] }) {
  const values = {};
  const given = new Set();
  const rest = [];
  for (let at = 0; at < args.length; at += 1) {
    if (options.includes(args[at])) {
      if (at + 1 >= args.length) return { error: `${args[at]} needs a value` };
      values[args[at]] = args[(at += 1)];
    } else if (flags.includes(args[at])) given.add(args[at]);
    else rest.push(args[at]);
  }
  return { values, flags: given, rest };
}

/** What the tokens and elements named change, read from the same graph the hook uses. */
function impact(args) {
  const { values, rest, error } = parse(args, { options: [ROOT_FLAG] });
  if (error || !rest.length) {
    console.error(`usage: ${IMPACT_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    const { unknown, ...report } = usages(required(values[ROOT_FLAG] ?? process.cwd()), rest);
    if (unknown) {
      for (const ref of unknown) console.error(`aidd-ui: no token or element named "${ref}"`);
      return EXIT_USAGE;
    }
    console.log(JSON.stringify(report, null, 2));
    return EXIT_VALID;
  });
}

/** Runs a command that refuses with a message and an exit code instead of printing a result. */
function refusing(run) {
  try {
    return run();
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(`aidd-ui: ${error.message}`);
    return EXIT_REFUSED;
  }
}

/** Writes the token files from the code the design system names, and says what it left. */
function extractTokens(args) {
  const { values, flags, rest, error } = parse(args, { options: [ROOT_FLAG], flags: [FORCE_FLAG] });
  if (error || rest.length) {
    console.error(`usage: ${EXTRACT_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    console.log(JSON.stringify(extraction.extract(values[ROOT_FLAG] ?? process.cwd(), { force: flags.has(FORCE_FLAG) }), null, 2));
    return EXIT_VALID;
  });
}

/** Raises the versions a change reaches, as the versions rules say. */
function bumpVersions(args) {
  const { values, flags, rest, error } = parse(args, { options: [ROOT_FLAG, TASK_FLAG, CHANGE_FLAG], flags: [BREAKING_FLAG, CREATED_FLAG, REMOVED_FLAG] });
  const created = flags?.has(CREATED_FLAG);
  const removed = flags?.has(REMOVED_FLAG);
  // one of a change, a creation or a removal; a creation or a removal states no change
  const stated = created || removed ? !(created && removed) && values[CHANGE_FLAG] === undefined && !flags.has(BREAKING_FLAG) : values?.[CHANGE_FLAG] !== undefined;
  if (error || !rest.length || values[TASK_FLAG] === undefined || !stated) {
    console.error(`usage: ${BUMP_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    const done = bump(values[ROOT_FLAG] ?? process.cwd(), { task: values[TASK_FLAG], change: values[CHANGE_FLAG], breaking: flags.has(BREAKING_FLAG), created, removed, refs: rest });
    console.log(JSON.stringify(done, null, 2));
    return EXIT_VALID;
  });
}

function publishSystem(args) {
  const { values, flags, rest, error } = parse(args, { options: [ROOT_FLAG], flags: [BREAKING_FLAG] });
  if (error || (rest.length && flags.has(BREAKING_FLAG))) {
    console.error(`usage: ${PUBLISH_USAGE}`);
    return EXIT_USAGE;
  }
  const root = values[ROOT_FLAG] ?? process.cwd();
  return refusing(() => {
    console.log(JSON.stringify(rest.length ? validateElements(root, rest) : publish(root, { breaking: flags.has(BREAKING_FLAG) }), null, 2));
    return EXIT_VALID;
  });
}

/** Makes one variant of a set the design system's own, and deletes the set. */
function keepVariant(args) {
  const { values, rest, error } = parse(args, { options: [ROOT_FLAG] });
  if (error || rest.length !== 2) {
    console.error(`usage: ${KEEP_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    console.log(JSON.stringify(drafts.keep(values[ROOT_FLAG] ?? process.cwd(), ...rest), null, 2));
    return EXIT_VALID;
  });
}

/** Writes a review from the showcase's copy on standard input, and records it in the history. */
function writeReview(args) {
  const { values, rest, error } = parse(args, { options: [ROOT_FLAG, TASK_FLAG] });
  if (error || rest.length !== 1 || values[TASK_FLAG] === undefined) {
    console.error(`usage: ${REVIEW_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    console.log(JSON.stringify(review(values[ROOT_FLAG] ?? process.cwd(), { task: values[TASK_FLAG], id: rest[0], text: fs.readFileSync(0, "utf8") }), null, 2));
    return EXIT_VALID;
  });
}

/** Runs a command that drives the browser: `takes` says whether its arguments fit, `run` gives what it prints. */
function drawing(args, usage, takes, run) {
  const { values, rest, error } = parse(args, { options: [ROOT_FLAG, TIMEOUT_FLAG] });
  const timeout = values?.[TIMEOUT_FLAG] === undefined ? undefined : Number(values[TIMEOUT_FLAG]);
  if (error || !takes(rest) || (timeout !== undefined && !(timeout > 0))) {
    console.error(`usage: ${usage}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    console.log(JSON.stringify(run(values[ROOT_FLAG] ?? process.cwd(), rest, timeout === undefined ? {} : { timeout }), null, 2));
    return EXIT_VALID;
  });
}

/** Captures the pages named at each width, for the assistant to look at. */
const lookAt = (args) => drawing(args, LOOK_USAGE, (pages) => pages.length > 0, look);

/** Draws the design of each captured state, for the assistant to compare. */
const compareStates = (args) => drawing(args, COMPARE_USAGE, (rest) => rest.length === 0, (root, _, options) => compare(root, options));

/** Writes a task's ui.md from the validated screens named. */
function handoffScreens(args) {
  const { values, rest, error } = parse(args, { options: [ROOT_FLAG] });
  if (error || rest.length < 2) {
    console.error(`usage: ${HANDOFF_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    const [task, ...ids] = rest;
    console.log(JSON.stringify(handoff(values[ROOT_FLAG] ?? process.cwd(), task, ids), null, 2));
    return EXIT_VALID;
  });
}

/** The design system folder's png captures, relative to it. */
function capturesOf(root) {
  const base = path.join(root, UI_DIR);
  const skipped = [SHOWCASE_DIR, DRAFTS_DIR].map((name) => path.join(base, name));
  return new Set(walk(base, (dir) => skipped.includes(dir)).filter((file) => file.endsWith(".png")).map((file) => relative(base, file)));
}

/** A set with problems shows them on its page, and the command prints them and exits 1. */
function writeShowcase(args) {
  const { values, rest, error } = parse(args, { options: [ROOT_FLAG, LANG_FLAG] });
  if (error || rest.length) {
    console.error(`usage: ${SHOWCASE_USAGE}`);
    return EXIT_USAGE;
  }
  return refusing(() => {
    const root = values[ROOT_FLAG] ?? process.cwd();
    const project = required(root);
    const lang = languageOf(values[LANG_FLAG]);
    const stylesheet = path.join(root, tokens.cssFileOf(project));
    const sets = drafts.setsOf(root);
    const pages = showcaseOf({ project, tokens: fs.existsSync(stylesheet) ? fs.readFileSync(stylesheet, "utf8") : null, captures: capturesOf(root), lang, sets });
    const dir = path.join(root, UI_DIR, SHOWCASE_DIR);
    const leaving = Object.keys(pages).filter((name) => path.basename(name) !== name);
    if (leaving.length) throw new Refusal(`${leaving.join(", ")} would be written outside ${SHOWCASE_DIR}/: make each record's id its file name (validate names it), then run showcase`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, ".gitignore"), "*\n");
    for (const [name, html] of Object.entries(pages)) fs.writeFileSync(path.join(dir, name), html);
    if (fs.existsSync(path.join(root, UI_DIR, DRAFTS_DIR))) fs.writeFileSync(path.join(root, UI_DIR, DRAFTS_DIR, drafts.IGNORE_FILE), drafts.IGNORE_ALL);
    console.log(JSON.stringify({ page: `${UI_DIR}/${SHOWCASE_DIR}/index.html`, pages: Object.keys(pages).length, lang, toJudge: leftToJudge(placed(project)) }, null, 2));
    const refused = sets.flatMap((set) => set.problems);
    if (!refused.length) return EXIT_VALID;
    console.log(formatAll(refused));
    return EXIT_INVALID;
  });
}


/** The command list on stderr, under the usage of `help`. */
function unknownCommand() {
  console.error(`usage: ${HELP_USAGE}\n${commandList()}`);
  return EXIT_USAGE;
}

/** Prints the help of the command named, or the list of commands when none is. */
function help([name]) {
  if (name === undefined) {
    console.log(commandList());
    return EXIT_VALID;
  }
  if (!Object.hasOwn(HELP, name)) return unknownCommand();
  console.log(helpText(name));
  return EXIT_VALID;
}

const COMMANDS = { validate, tokens: generateTokens, impact, extract: extractTokens, bump: bumpVersions, publish: publishSystem, keep: keepVariant, review: writeReview, look: lookAt, compare: compareStates, handoff: handoffScreens, showcase: writeShowcase, help };

function main([command, ...args]) {
  return Object.hasOwn(COMMANDS, command) ? COMMANDS[command](args) : unknownCommand();
}

module.exports = { problemsOf, findingOf, isError, COMMANDS };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
