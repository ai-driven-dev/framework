"use strict";
// Knows no kind: each contract names where its artifacts live (`scope`). Node built-ins only.
const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const host = require("./lib/host.cjs");

const CONTRACTS = path.join(__dirname, "lib", "contracts");
const SAFE_SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/u;
const STATE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const SKIPPED_DIRS = new Set([".git", "node_modules"]);
const WILDCARD = /[*{]/u;
const REF_SUFFIX = ".ref";
const MARK_SUFFIX = ".mark";
const MAX_LINES = 20;
// A flow run's route, as its runtime prints it: `node "<flow>/scripts/flow-state.cjs" "<task>" route <outcome>`.
const FLOW_ROUTE = /flow-state\.cjs["']?\s+(?:"([^"]+)"|'([^']+)'|([^\s"']+))\s+route(?=\s|$)(?:[ \t]+([^\s;&|]+))?/gu;
// The run a task folder holds; its `stops` are the outcomes that stop it from its current phase.
const FLOW_RUN = "flow.json";

const posix = (file) => file.split(path.sep).join("/");
/** One state folder per installed copy: the real path of this hooks folder tells copies apart. */
const copy = () => crypto.createHash("sha256").update(fs.realpathSync(__dirname)).digest("hex").slice(0, 16);
const sessionOf = (event) => (typeof event.sessionId === "string" && SAFE_SESSION_ID.test(event.sessionId) ? event.sessionId : null);

// ---- state: one folder per user and installed copy in the system temp folder ----

/** `<tmpdir>/aidd-hooks-<uid>/<copy>`, or null unless this user's alone; made only on `create`. */
function stateFolder(create) {
  return host.hooksFolder(copy(), create);
}

/** Writes beside the file, then renames over it: a planted link is replaced, not followed. */
function writeAtomic(file, text) {
  const next = `${file}.${process.pid}.${Date.now()}`;
  fs.writeFileSync(next, text, { flag: "wx", mode: 0o600 });
  fs.renameSync(next, file);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function sweepState(folder) {
  for (const name of fs.readdirSync(folder)) {
    const entry = path.join(folder, name);
    try {
      const stat = fs.lstatSync(entry);
      if (!stat.isDirectory() && Date.now() - stat.mtimeMs > STATE_MAX_AGE_MS) fs.unlinkSync(entry);
    } catch {
      // gone meanwhile, or not ours to remove
    }
  }
}

// ---- contracts: the copies under ./lib/contracts, judged by the one engine ----

/** Every carried contract, validated by the shared engine; an unloadable one is `broken`. */
function contracts() {
  if (!fs.existsSync(CONTRACTS)) return [];
  return fs
    .readdirSync(CONTRACTS)
    .filter((name) => name !== "lib")
    .sort()
    .map((name) => ({ name, file: path.join(CONTRACTS, name, "scripts", "contract.json") }))
    .filter((entry) => fs.existsSync(entry.file))
    .map((entry) => {
      try {
        entry.engine = require(path.join(CONTRACTS, "lib", "engine.cjs"));
        entry.contract = entry.engine.loadContract(entry.file);
        entry.scope = entry.contract.scope ?? [];
        entry.globs = entry.scope.map((glob) => entry.engine.globRegex(glob));
      } catch (error) {
        entry.broken = true;
        entry.error = error;
      }
      return entry;
    });
}

/** The folders above a project-relative file, nearest first, up to the project root. */
function ancestors(rel) {
  const found = [];
  for (let dir = path.posix.dirname(rel); dir !== "." && dir !== "/"; dir = path.posix.dirname(dir)) found.push(dir);
  return found;
}

const matches = (entry, rel) => entry.globs.some((glob) => glob.test(rel));
/** Whether the contract could judge the file: a scope glob matches it or its folder. */
const claims = (entry, rel) => entry.broken === true || matches(entry, rel) || ancestors(rel).some((dir) => matches(entry, dir));

/** A written file as a project-relative slash path, or null outside the project. */
function relative(cwd, file) {
  const rel = posix(path.relative(cwd, path.resolve(cwd, file)));
  return rel === "" || rel.startsWith("..") || path.isAbsolute(rel) ? null : rel;
}

// ---- glob expansion for the shell scan ----

/** What `fn` returns, or `fallback` when it throws: an unreadable entry is skipped, never fatal. */
function attempt(fn, fallback) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}
const statOf = (file) => attempt(() => fs.statSync(file, { throwIfNoEntry: false }), undefined);
const listOf = (dir, options) => attempt(() => fs.readdirSync(dir, options), []);

/** Every file below a folder, `.git` and `node_modules` left out. */
function filesBelow(dir) {
  const found = [];
  for (const entry of listOf(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) found.push(...filesBelow(path.join(dir, entry.name)));
    } else found.push(path.join(dir, entry.name));
  }
  return found;
}

/** Folders under `dir`, itself included, `.git` and `node_modules` left out. */
function foldersBelow(dir) {
  const found = [dir];
  for (const entry of listOf(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name)) found.push(...foldersBelow(path.join(dir, entry.name)));
  }
  return found;
}

/** The files a scope glob names, from its static prefix: `*` reads one folder, `**` walks below. */
function expand(root, glob, globRegex) {
  let found = [root];
  const segments = glob.split("/");
  for (const [index, segment] of segments.entries()) {
    const next = [];
    for (const dir of found) {
      if (!statOf(dir)?.isDirectory()) continue;
      // a trailing `**` is the folder itself: the final walk lists every file below it
      if (segment === "**") next.push(...(index === segments.length - 1 ? [dir] : foldersBelow(dir)));
      else if (!WILDCARD.test(segment)) next.push(path.join(dir, segment));
      else {
        const match = globRegex(segment);
        for (const name of listOf(dir)) if (match.test(name)) next.push(path.join(dir, name));
      }
    }
    found = next;
  }
  const files = [];
  const dirs = [];
  for (const entry of found) {
    const stat = statOf(entry);
    if (stat?.isDirectory()) dirs.push(entry);
    else if (stat) files.push(entry);
  }
  // `**` yields a folder and its subfolders: walk only the outermost, so each file is listed once.
  const outer = [];
  for (const dir of dirs.sort()) if (!outer.some((top) => dir.startsWith(top + path.sep))) outer.push(dir);
  return [...files, ...outer.flatMap(filesBelow)];
}

/** A linked worktree's root has a fresh .git file pointing to Git's per-worktree metadata. */
function isNewWorktree(marker, stat, since) {
  if (!stat.isFile() || stat.mtimeMs <= since) return false;
  const gitdir = attempt(() => /^gitdir: (.+)/u.exec(fs.readFileSync(marker, "utf8"))?.[1], undefined);
  return gitdir !== undefined && statOf(path.resolve(path.dirname(marker), gitdir.trim(), "commondir"))?.isFile();
}

/** Shares one Git time budget across the scan; a failed read keeps the existing mtime behavior. */
function checkoutReader() {
  const deadline = Date.now() + 1000;
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  env.GIT_OPTIONAL_LOCKS = "0";
  const git = (cwd, ...args) => {
    const timeout = deadline - Date.now();
    if (timeout <= 0) return null;
    return attempt(() => execFileSync("git", ["-c", "core.fsmonitor=false", ...args], {
      cwd, env, timeout, maxBuffer: 16 * 1024 * 1024, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    }).split("\0"), null);
  };
  return (root) => {
    const tracked = git(root, "ls-files", "-v", "--cached", "-z");
    const changed = tracked && git(root, "diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--name-only", "-z", "HEAD", "--");
    if (!changed) return null;
    // Only ordinary tracked files can be treated as clean. Git may skip checking the others.
    const files = new Set(tracked.filter((entry) => entry.startsWith("H ")).map((entry) => entry.slice(2)));
    for (const file of changed) files.delete(file);
    return { root, files };
  };
}

function withoutCheckoutCopies(files, since) {
  if (files.length === 0) return files;
  const roots = new Map();
  const readCheckout = checkoutReader();
  function checkoutAt(dir) {
    if (roots.has(dir)) return roots.get(dir);
    const marker = path.join(dir, ".git");
    const stat = statOf(marker);
    const parent = path.dirname(dir);
    let checkout = null;
    if (stat) {
      if (isNewWorktree(marker, stat, since)) checkout = readCheckout(dir);
    } else if (parent !== dir) {
      checkout = checkoutAt(parent);
    }
    roots.set(dir, checkout);
    return checkout;
  }
  return files.filter((file) => {
    const checkout = checkoutAt(path.dirname(file));
    return !checkout?.files.has(posix(path.relative(checkout.root, file)));
  });
}

/** Files in scope newer than `since`; `"shell": false` keeps files a command names. */
/** Such a contract's files are also written by an install, which names none. */
function modifiedSince(cwd, entries, since, commands) {
  const text = commands.join("\n").replaceAll("\\", "/");
  const globs = new Set();
  const seen = new Set();
  const found = [];
  const named = (entry) => entry.contract.shell === false;
  // The contracts every shell turn scans go first: a file shared with a named-only one stays.
  const usable = entries.filter((entry) => !entry.broken);
  for (const entry of [...usable.filter((e) => !named(e)), ...usable.filter(named)]) {
    if (named(entry) && text === "") continue;
    for (const glob of entry.scope) {
      if (globs.has(glob)) continue;
      globs.add(glob);
      for (const file of expand(cwd, glob, entry.engine.globRegex)) {
        if (seen.has(file)) continue;
        seen.add(file);
        if (statOf(file)?.mtimeMs > since && (!named(entry) || text.includes(relative(cwd, file)))) found.push(file);
      }
    }
  }
  return withoutCheckoutCopies(found, since);
}

// ---- goals ----

/** SessionStart: the reference time shell writes are told apart by; an existing one stays. */
function start(event) {
  const id = sessionOf(event);
  const folder = id && stateFolder(true);
  if (!folder) return;
  const ref = path.join(folder, `${id}${REF_SUFFIX}`);
  const stat = statOf(ref);
  if (stat === undefined || Date.now() - stat.mtimeMs > STATE_MAX_AGE_MS) writeAtomic(ref, String(Date.now()));
}

/** PostToolUse: notes files or the command in a mark of its own: parallel calls never share one. */
function mark(event) {
  const id = sessionOf(event);
  if (!id) return;
  const shell = event.files.length === 0 && typeof event.command === "string";
  let files = [];
  if (event.files.length > 0) {
    const entries = contracts();
    files = event.files.map((file) => path.resolve(event.cwd, file.path)).filter((file) => {
      const rel = relative(event.cwd, file);
      return rel !== null && entries.some((entry) => claims(entry, rel));
    });
  }
  if (files.length === 0 && !shell) return;
  const folder = stateFolder(true);
  const mark = shell ? { files, shell, command: event.command } : { files, shell };
  if (folder) writeAtomic(path.join(folder, `${id}.${process.pid}-${crypto.randomBytes(6).toString("hex")}${MARK_SUFFIX}`), JSON.stringify(mark));
}

/** The session's marks, merged and removed: each one is read once and consumed. */
function takeMarks(folder, id) {
  const turn = { files: [], shell: false, commands: [] };
  let found = false;
  for (const name of listOf(folder)) {
    if (!name.startsWith(`${id}.`) || !name.endsWith(MARK_SUFFIX)) continue;
    const file = path.join(folder, name);
    const mark = readJson(file);
    attempt(() => fs.rmSync(file, { force: true }));
    if (mark === null) continue;
    found = true;
    if (Array.isArray(mark.files)) turn.files.push(...mark.files.filter((f) => typeof f === "string"));
    if (mark.shell === true) turn.shell = true;
    if (typeof mark.command === "string") turn.commands.push(mark.command);
  }
  return found ? turn : null;
}

/** Heads every non-empty answer: fix the findings without rewriting what they do not name. */
const FIX_HINT = "These files break their AIDD contract. Fix each line below with a minimal edit; keep everything else as it is.";

/** The line of a failure that stops a contract from judging, never silenced. */
const brokenLine = (entry, error) => `${entry.name}: ${String(error?.message ?? error).split("\n")[0]}`;

/** The units of a written file the contract claims: the file, or the nearest folder with marker. */
function unitsOf(contract, globs, cwd, rel) {
  if (contract.unit === "file") return globs.some((glob) => glob.test(rel)) ? [path.join(cwd, rel)] : [];
  const folder = ancestors(rel).find((dir) => globs.some((glob) => glob.test(dir)) && fs.existsSync(path.join(cwd, dir, contract.marker)));
  return folder === undefined ? [] : [path.join(cwd, folder)];
}

/** Judges the written files by their contracts: each line maps to whether it tells a contract that could not judge. */
function verdicts(cwd, entries, written) {
  const lines = new Map();
  const done = new Set();
  for (const file of written) {
    const rel = relative(cwd, file);
    if (rel === null || !fs.existsSync(file)) continue;
    for (const entry of entries) {
      if (!claims(entry, rel)) continue;
      if (entry.broken) {
        lines.set(brokenLine(entry, entry.error), true);
        continue;
      }
      try {
        for (const target of unitsOf(entry.contract, entry.globs, cwd, rel)) {
          if (done.has(`${entry.name}\0${target}`)) continue;
          done.add(`${entry.name}\0${target}`);
          for (const found of entry.engine.check(entry.contract, target)) {
            if (written.has(found.path)) lines.set(`${posix(path.relative(cwd, found.path))}:${found.line} ${found.id} ${found.message}`, false);
          }
        }
      } catch (error) {
        lines.set(`${rel}: ${brokenLine(entry, error)}`, true);
      }
    }
  }
  return lines;
}

/** The answer telling the lines, capped, under the fix hint; empty when there is none. */
function report(lines) {
  if (lines.length === 0) return "";
  const shown = lines.slice(0, MAX_LINES);
  const more = lines.length - shown.length;
  return [FIX_HINT, ...shown, ...(more > 0 ? [`+${more} more: run the skill's validate script`] : [])].join("\n");
}

/** Judges the written files by their contracts; one line per finding, one per broken contract. */
const judge = (cwd, entries, written) => report([...verdicts(cwd, entries, written).keys()]);

/** Consumes the mark, never creates state, renews the reference time; a continued turn is mute. */
function atStop(event) {
  const id = sessionOf(event);
  const folder = id && stateFolder(false);
  if (!folder) return "";
  const refFile = path.join(folder, `${id}${REF_SUFFIX}`);
  try {
    sweepState(folder);
    const turn = takeMarks(folder, id);
    if (turn === null) return "";
    const entries = contracts();
    const written = new Set(turn.files.map((f) => path.resolve(f)));
    const since = Number(attempt(() => fs.readFileSync(refFile, "utf8"), Number.NaN));
    // a shell scan that fails must not lose the files the model's own writes marked
    if (turn.shell && Number.isFinite(since)) for (const file of attempt(() => modifiedSince(event.cwd, entries, since, turn.commands), [])) written.add(file);
    return judge(event.cwd, entries, written);
  } finally {
    try {
      writeAtomic(refFile, String(Date.now()));
    } catch {
      // the reference is only an optimisation of the next turn
    }
  }
}

/** Heads a refused route: the run moves on only once its reports hold. */
const ROUTE_HOLD = "This flow route waits until the task's reports hold their AIDD contract: fix them, then run the route again.";

/** Each route a shell command runs: its task folder, resolved against `cwd`, and its outcome. */
const routesOf = (command, cwd) => [...command.matchAll(FLOW_ROUTE)].map((match) => ({ task: path.resolve(cwd, match[1] ?? match[2] ?? match[3]), outcome: match[4] }));

/** The outcomes that stop the run of a task folder, as the run records them; none when it records none. */
function stopsOf(task) {
  const stops = readJson(path.join(task, FLOW_RUN))?.stops;
  return Array.isArray(stops) ? stops : [];
}

/** PreToolUse: refuses a flow route while a file of its task folder breaks this plugin's contracts. A route that stops the run, or a contract that cannot judge, never refuses. */
function holdRoute(event) {
  const routes = typeof event.command === "string" ? routesOf(event.command, event.cwd) : [];
  const onward = routes.filter(({ task, outcome }) => !stopsOf(task).includes(outcome));
  if (onward.length === 0) return;
  const files = new Set(onward.flatMap(({ task }) => filesBelow(task)).sort());
  const findings = [...verdicts(event.cwd, contracts(), files)].filter(([, broken]) => !broken).map(([line]) => line);
  if (findings.length > 0) host.refuse(`${ROUTE_HOLD}\n${report(findings)}`);
}

function main(goal) {
  try {
    const event = host.readEvent();
    if (event === undefined) return;
    if (goal === "start" && event.event === "SessionStart") start(event);
    else if (goal === "mark" && event.event === "PostToolUse") mark(event);
    else if (goal === "check" && event.event === "Stop") host.continueTurn(atStop(event));
    else if (goal === "gate" && event.event === "PreToolUse") holdRoute(event);
  } catch {
    // a broken check never fails the turn
  }
}

module.exports = { atStop };

if (require.main === module) {
  // before the goal: a host refusing by exit code sets its own
  process.exitCode = 0;
  main(process.argv[2]);
}
