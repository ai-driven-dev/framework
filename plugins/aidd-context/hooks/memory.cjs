#!/usr/bin/env node
"use strict";
/** Reads its event only through `lib/host.cjs`; its one state is what it last told the person, per session. Node built-ins only. */

const fs = require("node:fs");
const path = require("node:path");
const { markdownLines, descriptionOf } = require("./lib/markdown.cjs");
const { sessionOf, writeAtomic, sweepState } = require("./lib/hook-state.cjs");

const DOCS_DIR = "aidd_docs";
const MEMORY_SUBDIR = "memory";
const MEMORY_DIR = `${DOCS_DIR}/${MEMORY_SUBDIR}`;
// The folders read on demand, each under the line that names it in the block.
const ON_DEMAND_GROUPS = { internal: "Internal, decided by the team:", external: "External, decided by others:" };
// The folders other plugins write, each with what makes a task need it: listed while it holds a file or a folder of its own.
const PROJECT_FOLDERS = {
  ui: { title: "Design", description: "the design system and the screens, the reference for any interface work" },
  product: { title: "Product", description: "the product briefs, for whom and why" },
  backlog: { title: "Backlog", description: "the epics, stories, tasks, defects and spikes" },
};
const PROJECT_FOLDERS_HEADING = "Project folders:";
const EXCLUDED_FILES = new Set([".gitkeep", "README.md"]);

/** `fallback` when the path does not exist; any other error throws. */
function unlessMissing(read, fallback) {
  try {
    return read();
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return fallback;
    throw error;
  }
}

const entriesOf = (dir) => unlessMissing(() => fs.readdirSync(dir, { withFileTypes: true }), []);
const readTextOrNull = (file) => unlessMissing(() => fs.readFileSync(file, "utf8"), null);

function partsOf(file) {
  return file.slice(MEMORY_DIR.length + 1).split("/");
}

/** The bank's root files: the ones every session loads. */
function rootFiles(root) {
  return entriesOf(path.join(root, MEMORY_DIR))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && !EXCLUDED_FILES.has(entry.name))
    .map((entry) => `${MEMORY_DIR}/${entry.name}`)
    .sort();
}

/** Every bank file, links not followed. */
function bankFiles(root) {
  const found = [];
  const walk = (relative) => {
    for (const entry of entriesOf(path.join(root, relative))) {
      const next = `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(next);
      else if (entry.isFile()) found.push(next);
    }
  };
  walk(MEMORY_DIR);
  return found.sort();
}

/** Links resolved; a missing path resolves through its nearest existing folder. */
function realish(file) {
  try {
    return fs.realpathSync(file);
  } catch {
    const parent = path.dirname(file);
    return parent === file ? file : path.join(realish(parent), path.basename(file));
  }
}

// The state folder's name under the adapter's, and the suffix of a session's last told problems there.
const STATE = "aidd-context-memory";
const TOLD_SUFFIX = ".told";

/**
 * `problems` once per change in a session: none when the session was told these already. Forgotten once there
 * are none, so a problem fixed then back is told again. Without a session or a writable private state folder, always told.
 */
function onceChanged(event, problems) {
  const id = sessionOf(event);
  const folder = id && require("./lib/host.cjs").hooksFolder(STATE, problems.length > 0);
  if (!folder) return problems;
  sweepState(folder);
  const file = path.join(folder, `${id}${TOLD_SUFFIX}`);
  if (problems.length === 0) {
    fs.rmSync(file, { force: true });
    return problems;
  }
  const told = JSON.stringify(problems);
  if (readTextOrNull(file) === told) return [];
  try {
    writeAtomic(file, told);
  } catch {
    // told again next time rather than never
  }
  return problems;
}

/** What memory could not sync in the event's project, told once per change. */
const notSyncedOnce = (event) => onceChanged(event, sync(realish(path.resolve(event.cwd)), { onlyMissing: true }));

/** The bank lines lost since the last commit, as one case of `memory.messages.json`; none when nothing was lost. */
function lostOf(root) {
  const count = require("./lib/lost-lines.cjs").lostLines(root, MEMORY_DIR);
  if (count === 0) return [];
  return [{ case: count === 1 ? "lost-line" : "lost-lines", values: { dir: MEMORY_DIR, count: String(count) } }];
}

/** The turn's one Stop answer: artifact findings continue the turn; what memory could not sync
 * is the person's alone, since the model cannot always fix a line the team wrote. */
function atTurnEnd(event) {
  let artifacts = [];
  try {
    artifacts = require("./artifacts.cjs").atStop(event);
  } catch {
    // a broken artifact check never costs memory its own answer
  }
  if (event.stopActive) return undefined;
  const root = realish(path.resolve(event.cwd));
  const memory = onceChanged(event, [...sync(root, { onlyMissing: true }), ...lostOf(root)]);
  const person = [...artifacts, ...memory];
  return artifacts.length > 0 ? { kind: "continue", text: artifacts, person } : { kind: "inform", person };
}

/** Memory's messages, and the artifact check's whose findings share its answer at the turn end. */
function messages() {
  const own = require("./memory.messages.json");
  try {
    return { ...require("./artifacts.cjs").messages(), ...own };
  } catch {
    return own;
  }
}

// ---- sync ----------------------------------------------------------------------------------

// Comment markers: a bare tag opens an HTML block, and a loader skips an @import inside one.
const BLOCK_OPEN = "<!-- aidd_project_memory:start -->";
const BLOCK_CLOSE = "<!-- aidd_project_memory:end -->";

// Legacy markers, rewritten on the next run.
const LEGACY_BLOCK_OPEN = "<aidd_project_memory>";
const LEGACY_BLOCK_CLOSE = "</aidd_project_memory>";
const READ_ALL = "Before any work, read every file of this list whose content you do not already have.";
const READ_NEEDED = "Read one of these when the task needs it.";
const ORDERS = new Set([READ_ALL, READ_NEEDED, ...Object.values(ON_DEMAND_GROUPS), PROJECT_FOLDERS_HEADING]);
// The notes above the on-demand files and the other docs folders in a block of the former shape.
const FORMER_NOTES = ["<!-- read on demand, not auto-loaded -->", "<!-- folders other plugins own, read on demand -->"];

// Only Claude Code resolves `@` imports; AGENTS.md takes a markdown link.
const TARGET_FILES = [
  { path: "CLAUDE.md", syntax: "at" },
  { path: "AGENTS.md", syntax: "link" },
];

// Copilot reads AGENTS.md; its own file only points there.
const COPILOT_FILE = ".github/copilot-instructions.md";
const COPILOT_POINTER = "Project memory: [AGENTS.md](../AGENTS.md).";

function onDemandFiles(root) {
  return bankFiles(root).filter((file) => {
    const parts = partsOf(file);
    const name = parts[parts.length - 1];
    return Object.hasOwn(ON_DEMAND_GROUPS, parts[0]) && name.endsWith(".md") && !EXCLUDED_FILES.has(name);
  });
}

/** A dot file alone, such as the one Finder leaves, holds nothing. */
const projectFolders = (root) => Object.keys(PROJECT_FOLDERS).filter((name) => entriesOf(path.join(root, DOCS_DIR, name)).some((entry) => !entry.name.startsWith(".")));

/** Docs folders other than the bank: a block of the former shape listed them. */
function otherFolders(root) {
  return entriesOf(path.join(root, DOCS_DIR))
    .filter((entry) => entry.isDirectory() && entry.name !== MEMORY_SUBDIR)
    .map((entry) => `${DOCS_DIR}/${entry.name}/`);
}

const indexLine = (title, target, description) => `- [${title}](${target})${description === null ? "" : `: ${description}`}`;

/** A bank file's index line: its first heading, else its name, then its description when it has one. */
function bankLine(root, file, prefix) {
  const text = readTextOrNull(path.join(root, file)) ?? "";
  const heading = markdownLines(text).find(({ kind, text: line }) => kind === "text" && /^#\s/u.test(line));
  const title = heading?.text.replace(/^#\s+/u, "").replace(/[[\]]/gu, "").trim() || path.posix.basename(file, ".md");
  return indexLine(title, `${prefix}${file}`, descriptionOf(text));
}

function folderLine(name, prefix) {
  const { title, description } = PROJECT_FOLDERS[name];
  return indexLine(title, `${prefix}${DOCS_DIR}/${name}/`, description);
}

/** Blank lines around the imports, so no loader swallows them as an HTML block. */
function buildBlockLines(root, { rooted, onDemand, folders }, syntax, prefix = "") {
  const lines = [];
  const list = (heading, entries) => {
    if (entries.length > 0) lines.push("", heading, "", ...entries);
  };
  const indexed = (files) => files.map((file) => bankLine(root, file, prefix));
  if (syntax === "at") lines.push(...rooted.map((file) => `@${file}`));
  else list(READ_ALL, indexed(rooted));
  if (onDemand.length + folders.length > 0) lines.push("", READ_NEEDED);
  for (const [dir, heading] of Object.entries(ON_DEMAND_GROUPS)) list(heading, indexed(onDemand.filter((file) => partsOf(file)[0] === dir)));
  list(PROJECT_FOLDERS_HEADING, folders.map((name) => folderLine(name, prefix)));
  if (lines[0] === "") lines.shift();
  return lines.length === 0 ? [] : ["", ...lines, ""];
}

/** What a block of the former shape held for the same files: the generator's own lines, so rewritten. */
function formerLines({ rooted, onDemand, others }, syntax, prefix = "") {
  return [...FORMER_NOTES, ...rooted.map((file) => (syntax === "link" ? `[${file}](${prefix}${file})` : `@${file}`)), ...[...onDemand, ...others].map((entry) => `- ${entry}`)];
}

// An index line, of a bank file or a folder, is the generator's whatever its title and description say: neither is edited there.
const INDEX_LINE = new RegExp(`^- \\[[^\\]]*\\]\\((?:\\.\\./)*aidd_docs/(?:memory/[^\\s)]+|(?:${Object.keys(PROJECT_FOLDERS).join("|")})/)\\)(?:: .*)?$`, "u");

// A line the generator no longer writes is its to rewrite only as a bare path to what is gone.
const BARE_PATHS = [
  /^@(aidd_docs\/memory\/\S+)$/u,
  /^\[[^\]]+\]\((?:\.\.\/)*(aidd_docs\/memory\/[^\s)]+)\)$/u,
  /^- (aidd_docs\/\S+)$/u,
];

function isGeneratedLine(line, written, root) {
  if (line === "" || ORDERS.has(line) || written.has(line) || INDEX_LINE.test(line)) return true;
  for (const shape of BARE_PATHS) {
    const match = shape.exec(line);
    if (match) return !fs.existsSync(path.join(root, match[1]));
  }
  return false;
}

/** Markers own their line outside fences; status `none`, `ok` with lines, or `broken` with why. */
function findBlock(content, open, close, loose) {
  const outside = markdownLines(content).filter(({ kind }) => kind !== "fence");
  const at = (match) => outside.filter(({ source }) => match(source.trim())).map(({ number }) => number - 1);
  const opens = at((line) => line === open);
  const closes = at((line) => line === close);
  const odd = at((line) => line !== open && line !== close && loose.test(line));
  if (opens.length + closes.length + odd.length === 0) return { status: "none" };
  if (odd.length > 0) return { status: "broken", reason: "malformed-marker" };
  if (opens.length > 1 || closes.length > 1) return { status: "broken", reason: "duplicated-marker" };
  if (opens.length !== 1 || closes.length !== 1) return { status: "broken", reason: "unpaired-marker" };
  if (opens[0] > closes[0]) return { status: "broken", reason: "markers-out-of-order" };
  return { status: "ok", openLine: opens[0], closeLine: closes[0] };
}

const LOOSE_MARKER = /^<!--\s*aidd_project_memory:(?:start|end)\s*-->$/u;
const LOOSE_LEGACY_MARKER = /^<\/?aidd_project_memory>$/u;

function migrateLegacyMarkers(content, found) {
  if (found.status !== "ok") return content;
  const lines = content.split("\n");
  lines[found.openLine] = lines[found.openLine].replace(LEGACY_BLOCK_OPEN, BLOCK_OPEN);
  lines[found.closeLine] = lines[found.closeLine].replace(LEGACY_BLOCK_CLOSE, BLOCK_CLOSE);
  return lines.join("\n");
}

/** A marker left in a fence is a block nobody can fill. */
function blockProblem(content, found, legacy) {
  if (found.status === "broken") return found.reason;
  if (found.status === "ok" || legacy.status === "ok") return null;
  if (legacy.status === "broken") return legacy.reason;
  const quoted = [BLOCK_OPEN, BLOCK_CLOSE, LEGACY_BLOCK_OPEN, LEGACY_BLOCK_CLOSE].some((marker) => content.includes(marker));
  return quoted ? "markers-in-fence" : null;
}

/** A block line no generator wrote, or null. */
function foreignLine(lines, found, inner, root) {
  const written = new Set(inner);
  const block = lines.slice(found.openLine + 1, found.closeLine).map((line) => line.trim());
  return block.find((line) => !isGeneratedLine(line, written, root)) ?? null;
}

function spliceBlock(content, found, inner) {
  const lines = content.split("\n");
  const ending = lines[found.openLine].endsWith("\r") ? "\r" : "";
  const block = inner.map((line) => line + ending);
  return [...lines.slice(0, found.openLine + 1), ...block, ...lines.slice(found.closeLine)].join("\n");
}

/** Two names for one file are one target; CLAUDE.md takes `@` imports, any other a link. */
function existingTargets(root) {
  const claude = realish(path.join(root, "CLAUDE.md"));
  return TARGET_FILES
    .filter((target) => fs.existsSync(path.join(root, target.path)))
    .map((target) => {
      const file = fs.realpathSync(path.join(root, target.path));
      const climb = path.relative(path.dirname(file), root).split(path.sep).filter(Boolean).map(() => "..");
      return { ...target, file, syntax: file === claude ? "at" : "link", prefix: climb.length > 0 ? `${climb.join("/")}/` : "" };
    });
}

/** A file holding no block is left as it is: the wiring adds the markers, never the sync. */
function filledBlock(original, inner, former, root) {
  const current = findBlock(original, BLOCK_OPEN, BLOCK_CLOSE, LOOSE_MARKER);
  const legacy = findBlock(original, LEGACY_BLOCK_OPEN, LEGACY_BLOCK_CLOSE, LOOSE_LEGACY_MARKER);
  const problem = blockProblem(original, current, legacy);
  if (problem !== null) return { problem };
  if (current.status === "none" && legacy.status === "none") return { text: original };
  // Compared with the disk, so a legacy marker is rewritten even when the list is unchanged.
  const migrated = migrateLegacyMarkers(original, legacy);
  const found = findBlock(migrated, BLOCK_OPEN, BLOCK_CLOSE, LOOSE_MARKER);
  if (found.status !== "ok") return { problem: "duplicated-marker" };
  const foreign = foreignLine(migrated.split("\n").map((line) => line.replace(/\r$/u, "")), found, [...inner, ...former], root);
  if (foreign !== null) return { held: foreign };
  return { text: spliceBlock(migrated, found, inner) };
}

/** The pointer line replaces an old block; adding it to a file holding none is the wiring's. */
function pointedText(original, oldBlock, root) {
  const current = findBlock(original, BLOCK_OPEN, BLOCK_CLOSE, LOOSE_MARKER);
  const legacy = findBlock(original, LEGACY_BLOCK_OPEN, LEGACY_BLOCK_CLOSE, LOOSE_LEGACY_MARKER);
  const problem = blockProblem(original, current, legacy);
  if (problem !== null) return { problem };
  const migrated = migrateLegacyMarkers(original, legacy);
  const found = findBlock(migrated, BLOCK_OPEN, BLOCK_CLOSE, LOOSE_MARKER);
  const lines = migrated.split("\n");
  if (found.status !== "ok") return { text: original };
  const foreign = foreignLine(lines.map((line) => line.replace(/\r$/u, "")), found, oldBlock, root);
  if (foreign !== null) return { held: foreign };
  return { text: [...lines.slice(0, found.openLine), COPILOT_POINTER, ...lines.slice(found.closeLine + 1)].join("\n") };
}

const HELD = new Set(["EPERM", "EBUSY", "EACCES"]);

// A temp file older than this is a leftover of a write that died, never one in flight.
const LEFTOVER_AGE_MS = 60_000;
// A rename another process holds is retried this many times, this long apart: about 100 ms in all.
const RENAME_RETRIES = 4;
const RENAME_WAIT_MS = 25;
// What Atomics.wait sleeps on: one 32-bit cell nobody ever wakes.
const SLEEP_CELL_BYTES = Int32Array.BYTES_PER_ELEMENT;

/** Temp file then rename: a failed write leaves `file` whole; retries a held rename for ~100 ms. */
function replaceFile(file, text) {
  fs.accessSync(file, fs.constants.W_OK);
  const mode = fs.statSync(file).mode & 0o7777;
  const dir = path.dirname(file);
  const stem = `.${path.basename(file)}.`;
  for (const entry of entriesOf(dir)) {
    if (!entry.name.startsWith(stem) || !entry.name.endsWith(".tmp")) continue;
    try {
      if (Date.now() - fs.statSync(path.join(dir, entry.name)).mtimeMs > LEFTOVER_AGE_MS) fs.rmSync(path.join(dir, entry.name), { force: true });
    } catch {
      // a leftover that cannot be swept is not this write's failure
    }
  }
  const temp = path.join(dir, `${stem}${process.pid}.tmp`);
  try {
    const fd = fs.openSync(temp, "wx", mode);
    try {
      fs.writeFileSync(fd, text);
      fs.fchmodSync(fd, mode);
    } finally {
      fs.closeSync(fd);
    }
    for (let retry = 0; ; retry++) {
      try {
        fs.renameSync(temp, file);
        break;
      } catch (error) {
        if (!HELD.has(error.code) || retry === RENAME_RETRIES) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(SLEEP_CELL_BYTES)), 0, 0, RENAME_WAIT_MS);
      }
    }
  } catch (error) {
    fs.rmSync(temp, { force: true });
    throw error;
  }
}

// Atomic per file only: with several destinations, a failure leaves earlier ones updated.
function tryWrite(file, text, shown, notSynced) {
  try {
    replaceFile(file, text);
  } catch (error) {
    notSynced.push({ case: "not-written", values: { file: shown, error: error.code ?? error.message } });
  }
}

/** Stages nothing: a block it cannot fill is left as it is and named in the list as a case of `memory.messages.json`, never forced. */
/** `onlyMissing` names it only while it misses a bank file: one naming them all lost nothing. */
function sync(root, { onlyMissing = false } = {}) {
  const absolute = realish(path.resolve(root));
  const notSynced = [];
  if (!fs.existsSync(path.join(absolute, DOCS_DIR))) return notSynced;
  const lists = { rooted: rootFiles(absolute), onDemand: onDemandFiles(absolute), folders: projectFolders(absolute), others: otherFolders(absolute) };
  const wanted = [...lists.rooted, ...lists.onDemand];
  const settle = (shown, original, { text, problem, held }, file) => {
    const misses = !onlyMissing || wanted.some((bankFile) => !original.includes(bankFile));
    if (problem !== undefined) {
      if (misses) notSynced.push({ case: problem, values: { file: shown } });
    } else if (held !== undefined) {
      if (misses) notSynced.push({ case: "foreign-line", values: { file: shown, line: held } });
    } else if (text !== original) tryWrite(file, text, shown, notSynced);
  };

  for (const target of existingTargets(absolute)) {
    const original = readTextOrNull(target.file);
    if (original === null) continue;
    settle(target.path, original, filledBlock(original, buildBlockLines(absolute, lists, target.syntax, target.prefix), formerLines(lists, target.syntax, target.prefix), absolute), target.file);
  }

  // Copilot reads AGENTS.md: its own file's old block becomes the pointer, unless it is AGENTS.md.
  const copilot = path.join(absolute, COPILOT_FILE);
  const original = readTextOrNull(copilot);
  const sharesTarget = ["CLAUDE.md", "AGENTS.md"].some((name) => realish(path.join(absolute, name)) === realish(copilot));
  if (original !== null && !sharesTarget) {
    const oldBlock = [...formerLines(lists, "link", "../"), ...formerLines(lists, "at"), ...buildBlockLines(absolute, lists, "at")];
    settle(COPILOT_FILE, original, pointedText(original, oldBlock, absolute), copilot);
  }

  return notSynced;
}

module.exports = {
  TARGET_FILES,
  BLOCK_OPEN,
  BLOCK_CLOSE,
  LEGACY_BLOCK_OPEN,
  LEGACY_BLOCK_CLOSE,
  COPILOT_FILE,
  COPILOT_POINTER,
  sync,
};

const GOALS = { load: (event) => ({ kind: "inform", person: notSyncedOnce(event) }), sync: atTurnEnd };

if (require.main === module && Object.hasOwn(GOALS, process.argv[2])) require("./lib/host.cjs").run(GOALS[process.argv[2]], messages);
