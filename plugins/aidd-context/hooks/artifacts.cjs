"use strict";
// Knows no kind: each contract names where its artifacts live (`scope`). Node built-ins only.
const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const host = require("./lib/host.cjs");
const { STATE_MAX_AGE_MS, gitTimeLeft, sessionOf, readJson, writeAtomic, sweepState } = require("./lib/hook-state.cjs");

const CONTRACTS = path.join(__dirname, "lib", "contracts");
const REF_SUFFIX = ".ref";
const MARK_SUFFIX = ".mark";
const HEAD_SUFFIX = ".head";
const MAX_LINES = 20;
/** The byte ending each header line of `git cat-file --batch`. */
const NEWLINE = 0x0a;
const SKIPPED_DIRS = new Set([".git", "node_modules"]);
// A flow run's route, as its runtime prints it: `node "<flow>/scripts/flow-state.cjs" "<task>" route <outcome>`.
const FLOW_ROUTE = /flow-state\.cjs["']?\s+(?:"([^"]+)"|'([^']+)'|([^\s"']+))\s+route(?=\s|$)(?:[ \t]+([^\s;&|]+))?/gu;

const posix = (file) => file.split(path.sep).join("/");
// Hex digits of the hash naming a copy's state folder, and random bytes making a mark's name unique.
const COPY_ID_DIGITS = 16;
const MARK_ID_BYTES = 6;
/** One state folder per installed copy: the real path of this hooks folder tells copies apart. */
const copy = () => crypto.createHash("sha256").update(fs.realpathSync(__dirname)).digest("hex").slice(0, COPY_ID_DIGITS);

// ---- state: one folder per user and installed copy in the system temp folder ----

/** `<tmpdir>/aidd-hooks-<uid>/<copy>`, or null unless this user's alone; made only on `create`. */
function stateFolder(create) {
  return host.hooksFolder(copy(), create);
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

/** Whether the contract could judge the file: a scope glob matches it or its folder. */
const claims = (entry, rel) => entry.broken === true || entry.engine.claimedBy(entry.globs, rel);

/** A written file as a project-relative slash path, or null outside the project. */
function relative(cwd, file) {
  const rel = posix(path.relative(cwd, path.resolve(cwd, file)));
  return rel === "" || rel.startsWith("..") || path.isAbsolute(rel) ? null : rel;
}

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

// ---- the shell scan: what git sees changed, never a tree walk ----

const KIBIBYTE = 1024;
const MEBIBYTE = KIBIBYTE * KIBIBYTE;
const GIT_MAX_OUTPUT_MEBIBYTES = 16;
const GIT_MAX_OUTPUT_BYTES = GIT_MAX_OUTPUT_MEBIBYTES * MEBIBYTE;
/** `git status --porcelain` puts two status letters and a space before each path. */
const STATUS_TAG_LENGTH = 3;
/** `git ls-files -v` puts one tag letter and a space before each path; `H` is an ordinary tracked file. */
const FILE_TAG_LENGTH = 2;
const ORDINARY_TAG = "H";
/** `git diff --name-only` puts no tag before a path. */
const NAME_TAG_LENGTH = 0;
/** A commit id as git prints it, SHA-1 or SHA-256: a stored one reaches git only in this shape, never as an option. */
const COMMIT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;

/**
 * A git runner for `cwd`: the output of one call, or null once git fails, is missing or runs out
 * of the run's shared git budget. The session's own GIT_ variables never redirect it to another repository.
 * @param {string} cwd
 * @param {{ input?: string, binary?: boolean }} [options] what git reads, and whether its output stays bytes
 * @returns {(...args: string[]) => any}
 */
function gitIn(cwd, { input, binary = false } = {}) {
  /** @type {NodeJS.ProcessEnv} */
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  // five plugins' Stop hooks read the same index at once: none may take its lock
  env.GIT_OPTIONAL_LOCKS = "0";
  return (...args) => {
    const timeout = gitTimeLeft();
    if (timeout <= 0) return null;
    return attempt(() => execFileSync("git", ["-c", "core.fsmonitor=false", ...args], {
      cwd, env, timeout, maxBuffer: GIT_MAX_OUTPUT_BYTES, encoding: binary ? undefined : "utf8", input, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "ignore"],
    }), null);
  };
}

/**
 * The paths of NUL-separated git entries, each after its `tagLength` tag; `keep` filters on the tag.
 * @param {string} output
 * @param {number} tagLength
 * @param {(tag: string) => boolean} keep
 * @returns {string[]}
 */
function entryPaths(output, tagLength, keep) {
  return output
    .split("\0")
    .filter((entry) => entry.length > tagLength && keep(entry.slice(0, tagLength).trim()))
    .map((entry) => entry.slice(tagLength));
}

/** A glob's folder before its first wildcard segment, `.` when it opens with one. */
const GLOB_SEGMENT = /[*?{[]/u;
function rootOf(glob) {
  const segments = glob.split("/");
  const wild = segments.findIndex((segment) => GLOB_SEGMENT.test(segment));
  return (wild === -1 ? segments : segments.slice(0, wild)).join("/") || ".";
}

/** The folders the contracts' scopes start in, relative to the project. */
const scopeRoots = (entries) => [...new Set(entries.filter((entry) => !entry.broken).flatMap((entry) => entry.scope.map(rootOf)))];

/**
 * The project a hook's `cwd` belongs to, the folder the scopes are written from: the nearest folder above `cwd`
 * whose scope folder holds `cwd`, else `cwd`. The host reports the shell's last folder as the cwd, so a `cd` into
 * a task folder never moves the project.
 * @param {string} cwd
 * @param {any[]} entries
 * @returns {string}
 */
function projectOf(cwd, entries) {
  const roots = scopeRoots(entries).filter((root) => root !== ".");
  for (let dir = cwd; path.dirname(dir) !== dir; ) {
    dir = path.dirname(dir);
    const rel = posix(path.relative(dir, cwd));
    if (roots.some((root) => rel === root || rel.startsWith(`${root}/`))) return dir;
  }
  return cwd;
}

/** The folders of the contracts' scopes that `project` holds: git is asked about these alone, and not at all when there is none. */
const existingRoots = (project, entries) => scopeRoots(entries).filter((root) => fs.existsSync(path.join(project, root)));

/**
 * The files git sees changed below `roots` of `cwd`, relative to it: modified, added or untracked, the tracked
 * files git is told not to look at (assume-unchanged, skip-worktree), which status hides, and the files
 * committed since `base`. What git ignores is never listed. Null outside a git repository or when git fails;
 * a `base` git cannot reach adds nothing.
 * @param {string} cwd
 * @param {string[]} roots folders relative to `cwd`, each one existing
 * @param {string | null} base the commit the session started on
 * @returns {Set<string> | null}
 */
function changedPaths(cwd, roots, base) {
  const git = gitIn(cwd);
  const prefix = git("rev-parse", "--show-prefix")?.trim();
  const status = prefix === undefined ? null : git("status", "--porcelain", "-z", "--untracked-files=all", "--no-renames", "--", ...roots);
  if (prefix === undefined || status === null) return null;
  const skipped = git("ls-files", "-v", "-z", "--full-name", "--", ...roots) ?? "";
  const committed = base === null ? "" : (git("diff", "--name-only", "-z", "--no-renames", `${base}..HEAD`, "--", ...roots) ?? "");
  const paths = [
    ...entryPaths(status, STATUS_TAG_LENGTH, () => true),
    ...entryPaths(skipped, FILE_TAG_LENGTH, (tag) => tag !== ORDINARY_TAG),
    ...entryPaths(committed, NAME_TAG_LENGTH, () => true),
  ];
  // both list paths from the repository root: keep them relative to `cwd`, like a mark's
  return new Set(paths.filter((rel) => rel.startsWith(prefix)).map((rel) => rel.slice(prefix.length)));
}

/**
 * Files the turn's shell commands, or any other writer, changed since `since` in a contract's scope.
 * The candidates come from git, so nothing is walked; outside git there are none, and only the
 * marked files are judged. A `"shell": false` contract keeps only the files a command names: an
 * install also writes them, and names none.
 * @param {string} cwd
 * @param {any[]} entries
 * @param {number} since
 * @param {string[]} commands
 * @param {string | null} base the commit the session started on
 * @returns {string[]}
 */
function changedSince(cwd, entries, since, commands, base) {
  const usable = entries.filter((entry) => !entry.broken);
  // git looks only where a contract could claim a file: a project holding none of those folders runs no git
  const roots = existingRoots(cwd, usable);
  const paths = roots.length === 0 ? null : changedPaths(cwd, roots, base);
  if (paths === null) return [];
  const text = commands.join("\n").replaceAll("\\", "/");
  const scanned = usable.filter((entry) => entry.contract.shell !== false);
  const named = usable.filter((entry) => entry.contract.shell === false);
  /** @param {string} rel */
  const inScope = (rel) => scanned.some((entry) => claims(entry, rel)) || (text.includes(rel) && named.some((entry) => claims(entry, rel)));
  // scope first: a candidate no contract claims costs no file system call
  return [...paths]
    .filter((rel) => inScope(rel) && statOf(path.join(cwd, rel))?.mtimeMs > since)
    .map((rel) => path.join(cwd, rel));
}

// ---- goals ----

/** The commit the project's HEAD names, or null outside git, before a first commit, or when the project holds no scope folder. */
function headOf(cwd) {
  const entries = contracts();
  const project = projectOf(cwd, entries);
  if (existingRoots(project, entries).length === 0) return null;
  const head = gitIn(project)("rev-parse", "--verify", "--quiet", "HEAD")?.trim();
  return head !== undefined && COMMIT_ID.test(head) ? head : null;
}

/** The commit a session started on, as its start stored it, or null. */
function startCommitOf(folder, id) {
  const head = attempt(() => fs.readFileSync(path.join(folder, `${id}${HEAD_SUFFIX}`), "utf8").trim(), "");
  return COMMIT_ID.test(head) ? head : null;
}

/** SessionStart: the reference time shell writes are told apart by, and the commit shell commits are told apart by; existing ones stay. */
function start(event) {
  const id = sessionOf(event);
  const folder = id && stateFolder(true);
  if (!folder) return;
  const ref = path.join(folder, `${id}${REF_SUFFIX}`);
  const stat = statOf(ref);
  const fresh = stat === undefined || Date.now() - stat.mtimeMs > STATE_MAX_AGE_MS;
  if (fresh) writeAtomic(ref, String(Date.now()));
  const headFile = path.join(folder, `${id}${HEAD_SUFFIX}`);
  if (!fresh && statOf(headFile) !== undefined) return;
  // written even with no commit: a started session's base is then nothing, never a later commit
  writeAtomic(headFile, attempt(() => headOf(event.cwd), null) ?? "");
}

/** PostToolUse: notes files or the command in a mark of its own: parallel calls never share one. */
function mark(event) {
  const id = sessionOf(event);
  if (!id) return;
  const shell = event.files.length === 0 && typeof event.command === "string";
  let files = [];
  if (event.files.length > 0) {
    const entries = contracts();
    const project = projectOf(event.cwd, entries);
    files = event.files.map((file) => path.resolve(event.cwd, file.path)).filter((file) => {
      const rel = relative(project, file);
      return rel !== null && entries.some((entry) => claims(entry, rel));
    });
  }
  if (files.length === 0 && !shell) return;
  const folder = stateFolder(true);
  const mark = shell ? { files, shell, command: event.command } : { files, shell };
  if (folder) writeAtomic(path.join(folder, `${id}.${process.pid}-${crypto.randomBytes(MARK_ID_BYTES).toString("hex")}${MARK_SUFFIX}`), JSON.stringify(mark));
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

// ---- the session's base: what a file already broke when the session started is not the turn's ----

/** The commit the session started on, else, with no start, the last one: what the files held before the turn; null when none. */
function baseOf(project, folder, id) {
  if (statOf(path.join(folder, `${id}${HEAD_SUFFIX}`)) !== undefined) return startCommitOf(folder, id);
  const head = gitIn(project)("rev-parse", "--verify", "--quiet", "HEAD")?.trim();
  return head !== undefined && COMMIT_ID.test(head) ? head : null;
}

/**
 * Where the unit `rel` was in `base`: there, else the one file or folder of its name that git no longer
 * finds, which a move left behind; null for a unit the session made.
 */
function oldPathOf(git, base, rel, folder, roots, ancestors) {
  const here = git("ls-tree", "--name-only", "-z", base, "--", folder ? `${rel}/` : rel);
  if (here === null) return null;
  if (here !== "") return rel;
  const gone = (git("diff", "--name-only", "-z", "--relative", "--no-renames", "--diff-filter=D", base, "--", ...roots) ?? "").split("\0").filter(Boolean);
  const name = path.posix.basename(rel);
  const moved = new Set(folder ? gone.flatMap((file) => ancestors(file).filter((dir) => path.posix.basename(dir) === name)) : gone.filter((file) => path.posix.basename(file) === name));
  return moved.size === 1 ? [...moved][0] : null;
}

/** A finding as the base and the turn compare it: file, rule and message, never the line, which an edit above it moves. */
const keyOf = (rel, found) => `${rel}\0${found.id}\0${found.message}`;

/**
 * How many times each finding of `entry` held in the unit `rel` as it was in `base`: its folder, or a file's
 * own folder, rebuilt from git in a temp folder, since a check may read a neighbour. Empty when the unit is new
 * or cannot be rebuilt: the turn is then judged on everything it holds.
 */
function baseFindings(entry, project, base, rel, roots) {
  const counts = new Map();
  const folder = entry.contract.unit !== "file";
  const git = gitIn(project);
  const old = oldPathOf(git, base, rel, folder, roots, entry.engine.ancestors);
  if (old === null) return counts;
  const [oldDir, newDir] = folder ? [old, rel] : [path.posix.dirname(old), path.posix.dirname(rel)];
  const blobs = (git("ls-tree", ...(folder ? ["-r"] : []), "-z", base, "--", `${oldDir}/`) ?? "")
    .split("\0")
    .map((line) => line.split("\t"))
    .filter(([meta]) => meta?.split(" ")[1] === "blob")
    .map(([meta, file]) => ({ id: meta.split(" ")[2], file: oldDir === "." ? file : file.slice(oldDir.length + 1) }));
  const out = blobs.length === 0 ? null : gitIn(project, { input: `${blobs.map((blob) => blob.id).join("\n")}\n`, binary: true })("cat-file", "--batch");
  if (out === null) return counts;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aidd-artifact-base-"));
  try {
    let at = 0;
    for (const blob of blobs) {
      const eol = out.indexOf(NEWLINE, at);
      const size = Number(out.subarray(at, eol).toString("utf8").split(" ")[2]);
      const file = path.join(tmp, newDir, blob.file);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, out.subarray(eol + 1, eol + 1 + size));
      at = eol + 1 + size + 1;
    }
    for (const found of entry.engine.check(entry.contract, path.join(tmp, rel))) {
      const key = keyOf(posix(path.relative(tmp, found.path)), found);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  } catch {
    counts.clear();
  } finally {
    attempt(() => fs.rmSync(tmp, { recursive: true, force: true }));
  }
  return counts;
}

/** The findings the turn added: each one the base already held, as often as it held it, is dropped. */
function addedSince(findings, cwd, counts) {
  return findings.filter((found) => {
    const key = keyOf(posix(path.relative(cwd, found.path)), found);
    const left = counts.get(key) ?? 0;
    if (left > 0) counts.set(key, left - 1);
    return left === 0;
  });
}

/** One line of the answer: a case of `artifacts.messages.json` and its values. */
const say = (name, values) => ({ case: name, values });

/** The line of a failure that stops a contract from judging, never silenced. */
const brokenLine = (entry, error, file = "") => say(file === "" ? "broken" : "broken-file", { file, contract: entry.name, error: String(error?.message ?? error).split("\n")[0] });

/** The units of a written file the contract claims: the file, or the nearest folder with marker. */
function unitsOf(contract, globs, cwd, rel) {
  if (contract.unit === "file") return globs.some((glob) => glob.test(rel)) ? [path.join(cwd, rel)] : [];
  const folder = require(path.join(CONTRACTS, "lib", "engine.cjs")).ancestors(rel).find((dir) => globs.some((glob) => glob.test(dir)) && fs.existsSync(path.join(cwd, dir, contract.marker)));
  return folder === undefined ? [] : [path.join(cwd, folder)];
}

/**
 * The installed template a finding's rule asks its file to match, when the rule has one and it exists.
 * @param {{ dir: string, rules?: Record<string, { template?: string }> }} contract
 * @param {string} ruleId
 * @returns {string | null} an absolute path
 */
function templateOf(contract, ruleId) {
  const name = contract.rules?.[ruleId]?.template;
  if (typeof name !== "string") return null;
  const file = path.resolve(contract.dir, name);
  return fs.existsSync(file) ? file : null;
}

/**
 * One template line per shown failing file and template, not per finding.
 * @param {{ case: string, values: { file: string } }[]} shown the lines of the answer
 * @param {Map<string, Set<string>>} templates absolute template paths by project-relative file
 */
function templateLines(shown, templates) {
  return [...templates].filter(([rel]) => shown.some((line) => line.case !== "broken" && line.values.file === rel)).flatMap(([rel, files]) => [...files].map((template) => say("template", { file: rel, template })));
}

/** Judges the written files by their contracts, against what they held at `base()`: one line per finding the turn
 * added, one per broken contract, and the templates the failing files must match. */
function verdicts(cwd, entries, written, { base = () => null, ...options } = {}) {
  const lines = new Map();
  const add = (line) => lines.set(JSON.stringify(line), line);
  const templates = new Map();
  const done = new Set();
  for (const file of written) {
    const rel = relative(cwd, file);
    if (rel === null || !fs.existsSync(file)) continue;
    for (const entry of entries) {
      if (!claims(entry, rel)) continue;
      if (entry.broken) {
        add(brokenLine(entry, entry.error));
        continue;
      }
      try {
        for (const target of unitsOf(entry.contract, entry.globs, cwd, rel)) {
          if (done.has(`${entry.name}\0${target}`)) continue;
          done.add(`${entry.name}\0${target}`);
          const findings = entry.engine.check(entry.contract, target, options).filter((found) => written.has(found.path));
          const commit = findings.length === 0 ? null : base();
          const counts = commit === null ? new Map() : baseFindings(entry, cwd, commit, posix(path.relative(cwd, target)), existingRoots(cwd, entries));
          for (const found of addedSince(findings, cwd, counts)) {
            const foundRel = posix(path.relative(cwd, found.path));
            add(say("finding", { file: foundRel, line: found.line, rule: found.id, fix: found.message }));
            const template = templateOf(entry.contract, found.id);
            if (template !== null) templates.set(foundRel, (templates.get(foundRel) ?? new Set()).add(template));
          }
        }
      } catch (error) {
        add(brokenLine(entry, error, rel));
      }
    }
  }
  return { lines: [...lines.values()], templates };
}

/** The lines, capped, under the line asking to fix them; none when there is none. */
function report({ lines, templates }) {
  if (lines.length === 0) return [];
  const shown = lines.slice(0, MAX_LINES);
  const more = lines.length - shown.length;
  return [say("fix"), ...shown, ...templateLines(shown, templates), ...(more > 0 ? [say("more", { count: more })] : [])];
}

/** Judges the written files by their contracts, under the line asking to fix them; none when clean. */
const judge = (cwd, entries, written, options) => report(verdicts(cwd, entries, written, options));

/** Consumes the mark, never creates state, renews the reference time; a continued turn is mute. */
function atStop(event) {
  const id = sessionOf(event);
  const folder = id && stateFolder(false);
  if (!folder) return [];
  const refFile = path.join(folder, `${id}${REF_SUFFIX}`);
  try {
    sweepState(folder);
    const turn = takeMarks(folder, id);
    if (turn === null) return [];
    const entries = contracts();
    const project = projectOf(event.cwd, entries);
    const written = new Set(turn.files.map((f) => path.resolve(f)));
    const since = Number(attempt(() => fs.readFileSync(refFile, "utf8"), Number.NaN));
    // a shell scan that fails must not lose the files the model's own writes marked
    if (turn.shell && Number.isFinite(since)) for (const file of attempt(() => changedSince(project, entries, since, turn.commands, startCommitOf(folder, id)), [])) written.add(file);
    let commit;
    const base = () => (commit === undefined ? (commit = attempt(() => baseOf(project, folder, id), null)) : commit);
    // a turn end judges what the session edited, so it spares an artifact written before a rule it predates
    return judge(project, entries, written, { base, lenient: true });
  } finally {
    try {
      writeAtomic(refFile, String(Date.now()));
    } catch {
      // the reference is only an optimisation of the next turn
    }
  }
}

/**
 * The task folder of the worktree's open run, as the project spells it, read through the flow runtime's own helper; undefined
 * when the worktree runs no flow, git is out of the run's budget, or this copy ships no run helper.
 * @param {string} project
 * @returns {string | undefined}
 */
function openRunTask(project) {
  const left = gitTimeLeft();
  // a timeout of 0 never ends: no budget left is no repository
  if (left <= 0) return undefined;
  return attempt(() => {
    const { repositoryOf, readPointer } = require("./flow-run.cjs");
    const repository = repositoryOf(project, left);
    const task = repository && readPointer(repository)?.task;
    if (!task) return undefined;
    // the pointer holds the real path as the system spells it; the project may be reached through a link or another spelling
    const rel = path.relative(fs.realpathSync.native(project), task);
    return rel.startsWith("..") || path.isAbsolute(rel) ? task : path.join(project, rel);
  }, undefined);
}

/** Whether `dir` holds a flow run: only a run's task folder is judged, never whatever tree a command names. */
const holdsRun = (dir) => attempt(() => fs.existsSync(path.join(dir, require("./flow-run.cjs").STATE_FILE)), false);

/** Each route a shell command runs: its task folder, resolved against `cwd`, or against the project when `cwd`
 * holds no such run (the command went back there first), else the worktree's open run (a shell variable the hook never
 * sees expanded, or a folder holding no run), and its outcome. A route whose run is found nowhere judges nothing. */
function routesOf(command, cwd, project) {
  let open = null;
  const openRun = () => (open ??= { task: openRunTask(project) }).task;
  const resolve = (task) => [cwd, project].map((base) => path.resolve(base, task)).find(holdsRun) ?? openRun();
  return [...command.matchAll(FLOW_ROUTE)].flatMap((match) => {
    const task = resolve(match[1] ?? match[2] ?? match[3]);
    return task ? [{ task, outcome: match[4] }] : [];
  });
}

/** The outcomes that stop the run of a task folder, as the run records them; none when it records none, or this copy ships no run helper. */
function stopsOf(task) {
  const stops = attempt(() => readJson(path.join(task, require("./flow-run.cjs").STATE_FILE))?.stops, undefined);
  return Array.isArray(stops) ? stops : [];
}

/** PreToolUse: refuses a flow route while a file of its task folder breaks this plugin's contracts,
 * under the line saying the route waits. A route that stops the run, or a contract that cannot judge, never refuses. */
function holdRoute(event) {
  if (typeof event.command !== "string" || [...event.command.matchAll(FLOW_ROUTE)].length === 0) return undefined;
  const entries = contracts();
  const project = projectOf(event.cwd, entries);
  const onward = routesOf(event.command, event.cwd, project).filter(({ task, outcome }) => !stopsOf(task).includes(outcome));
  if (onward.length === 0) return undefined;
  const files = new Set(onward.flatMap(({ task }) => filesBelow(task)).sort());
  const judged = verdicts(project, entries, files);
  const findings = report({ ...judged, lines: judged.lines.filter((line) => line.case === "finding") });
  return findings.length > 0 ? { kind: "refuse", text: [say("route-hold"), ...findings] } : undefined;
}

/** The verdict of one goal: start and mark keep the turn's state and answer nothing; check asks
 * once, at the turn end, to fix what the turn broke; gate refuses a flow route its reports do not hold. */
function verdictOf(goal, event) {
  if (goal === "start" && event.event === "SessionStart") start(event);
  else if (goal === "mark" && event.event === "PostToolUse") mark(event);
  else if (goal === "check" && event.event === "Stop") return { kind: "continue", text: atStop(event) };
  else if (goal === "gate" && event.event === "PreToolUse") return holdRoute(event);
  return undefined;
}

const messages = () => require("./artifacts.messages.json");

module.exports = { atStop, messages };

if (require.main === module) host.run((event) => verdictOf(process.argv[2], event), messages);
