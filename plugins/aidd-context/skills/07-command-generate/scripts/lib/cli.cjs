"use strict";
// Source: scripts/writer-kit/cli.cjs. Each skills/*/scripts/lib/cli.cjs is a copy: edit the source, then run node scripts/check/run.cjs --fix.
// The command-line contract every generator writer shares: its options, its outcomes and its exit codes.
// A writer prints exactly one JSON object on stdout: its result, or `{ error: { code, message } }`.

const EXIT = { OK: 0, REFUSED: 1, USAGE: 2, FILESYSTEM: 3, INTERNAL: 4 };

/** A request the writer understood and declines; the caller can fix it and retry. */
class Refusal extends Error {}
/** A command line the writer cannot read. */
class UsageError extends Error {}

const refuse = (message) => {
  throw new Refusal(message);
};

/**
 * Reads `--flag` and `--name value` options, each at most once.
 * Which combinations a writer accepts is its own check, made on the returned options.
 */
function parseOptions(argv, { flags, values }) {
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i];
    const known = flags.includes(name) || values.includes(name);
    if (!known || name in options) throw new UsageError(`Bad option: ${name}`);
    if (flags.includes(name)) {
      options[name] = true;
      continue;
    }
    const value = argv[++i];
    if (!value || value.startsWith("--")) throw new UsageError(`Missing value: ${name}`);
    options[name] = value;
  }
  return options;
}

/** Refuses the command line when one of `names` is missing: "--a, --b and --c are required." */
function requireOptions(options, names) {
  if (names.every((name) => options[name])) return;
  throw new UsageError(`${names.slice(0, -1).join(", ")} and ${names.at(-1)} are required.`);
}

// Node starts most system messages with the error code; a message built by hand gets it too.
const systemMessage = (error) => (error.message.startsWith(`${error.code}:`) ? error.message : `${error.code}: ${error.message}`);

/** The exit code and error body of a failure. Every failure is reported, a writer bug included, so the model never reads a stack trace. */
function failureOf(error) {
  if (error instanceof UsageError) return { code: EXIT.USAGE, error: { code: "USAGE", message: error.message } };
  if (error instanceof Refusal) return { code: EXIT.REFUSED, error: { code: "REFUSED", message: error.message } };
  if (error?.code) return { code: EXIT.FILESYSTEM, error: { code: "FILESYSTEM", message: systemMessage(error) } };
  const message = `Writer bug: ${error?.message ?? error}. Report it; changing the request will not fix it.`;
  return { code: EXIT.INTERNAL, error: { code: "INTERNAL", message } };
}

const printJson = (value) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);

/** `--detect --project <dir>`: the `known` hosts the project has installed; it takes no other option. */
function detect(argv, known) {
  const options = parseOptions(argv, { flags: ["--detect"], values: ["--project"] });
  if (!options["--project"]) throw new UsageError("--project is required.");
  // Required here, not above: project-files.cjs requires this file.
  const project = require("./project-files.cjs").realProject(options["--project"]);
  return { hosts: require("./detect.cjs").detectHosts(project, known) };
}

/** Runs `main` on the process arguments and reports its result or failure; `--detect` answers with the `known` hosts present and writes nothing. */
function runWriter(main, known) {
  try {
    const argv = process.argv.slice(2);
    printJson(argv.includes("--detect") ? detect(argv, known) : main(argv));
    process.exitCode = EXIT.OK;
  } catch (thrown) {
    const failure = failureOf(thrown);
    printJson({ error: failure.error });
    process.exitCode = failure.code;
  }
}

module.exports = { EXIT, UsageError, refuse, parseOptions, requireOptions, failureOf, runWriter };
