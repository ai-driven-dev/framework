// Sync SessionStart, except after a compaction: says the branch has no task. Never blocks.
const { guardedContext } = require("./lib/context.cjs");
const { branchDeclaration, headOf } = require("./lib/git.cjs");
const { run } = require("./lib/host.cjs");

/** The working branch of `cwd` when no declaration was made on it, else null. */
function undeclaredBranch(cwd) {
  const { branch, role } = headOf(cwd, process.env);
  return role === "working" && branchDeclaration(cwd, branch, process.env) === null ? branch : null;
}

/** Tells the person, once a session starts, that its branch has no task; never the model. */
function remind(event) {
  if (event.event !== "SessionStart" || event.raw.source === "compact") return undefined;
  const context = guardedContext(event.raw);
  if (context === null) return undefined;
  const branch = undeclaredBranch(context.cwd);
  if (branch === null) return undefined;
  return { kind: "inform", person: [{ case: "no-task", values: { branch } }] };
}

if (process.argv[2] === "remind") run(remind, () => require("./task.messages.json"));
