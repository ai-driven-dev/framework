const fs = require("node:fs");
const path = require("node:path");
const { list, cells, frontMatterEnd, LINE_BREAK } = require("./markdown.cjs");
const { placed, byId, isSystem, fm, verdictRows, stateVerdict, REVIEW_KIND, VERDICTS_SECTION, SYSTEM_ID, INTEGER_VERSION, STATUS_DEPRECATED, BREAKING, NOT_BREAKING, SEMVER, reviewStatesOf } = require("./model.cjs");
const { Refusal, required, withoutTrailingSeparators, HISTORY_FILE, CODE_DEBT_FILE } = require("./project.cjs");
const { usages } = require("./graph.cjs");
const { citations, tokenNameOf } = require("./tokens.cjs");
const { colourDebt, parseLink } = require("./code.cjs");
const { jsonText } = require("./resolver.cjs");
const { isReviewed, fingerprint, currentRow, TASKS_DIR, REMOVED, VALIDATED, byVersion, rowsOf, taskList, brokenTasks } = require("./history.cjs");

const ROW_START = "|";
const COLUMNS = ["Id", "Version", "Change", "Breaking", "Task", "Fingerprint"];
const headerOf = (columns) => [rowOf(...columns), rowOf(...columns.map(() => "---"))];
const HISTORY_HEADER = ["# History", "", ...headerOf(COLUMNS)].join(LINE_BREAK) + LINE_BREAK;
const FIRST_VERSION = "1";
const FIRST_SYSTEM_VERSION = "1.0.0";
const CREATED = "created";
const PUBLISHED = "published";
const VERDICTS_HEADING = `## ${VERDICTS_SECTION}`;
const OK = "ok";
const SCREEN = "screen";
const ALREADY_RAISED = "already raised for this task";
const CARRIAGE_RETURN = "\r";
const CELL_BREAKERS = /[|\r\n]/;

/** `lines` with front matter `key: value` set, ending as `end` says; an absent key is a refusal. */
function setFront(lines, key, value, end, file) {
  const close = frontMatterEnd(lines);
  const at = lines.findIndex((line, index) => index > 0 && index < close && line.startsWith(`${key}:`));
  if (at < 0) throw new Refusal(`${file} has no ${key} line in its front matter`);
  lines[at] = `${key}: ${value}${end}`;
}

/** Index of the last row of the first table under `heading`, or of the first table without one. */
function lastRowOf(lines, heading, file) {
  const section = heading === null ? -1 : lines.findIndex((line) => line.trim() === heading);
  const start = heading !== null && section < 0 ? -1 : lines.findIndex((line, at) => at > section && line.trim().startsWith(ROW_START));
  if (start < 0) throw new Refusal(heading === null ? `${file} has no table` : `${file} has no table under "${heading}"`);
  let last = start;
  while (lines[last + 1]?.trim().startsWith(ROW_START)) last += 1;
  return last;
}

/** `lines` with `row` added after the last row of the first table under `heading`. */
const addRow = (lines, heading, row, end, file) => lines.splice(lastRowOf(lines, heading, file) + 1, 0, `${row}${end}`);

function rowOf(...cells) {
  return `${ROW_START}${cells.map((cell) => (cell === "" ? " " : ` ${cell} `)).join(ROW_START)}${ROW_START}`;
}

function editing(root) {
  const edited = new Map(); // file -> {lines, end}
  return {
    editOf(file, fallback = null) {
      if (!edited.has(file)) {
        const full = path.join(root, file);
        // Read as written: a line end or byte order mark survives.
        const content = fallback !== null && !fs.existsSync(full) ? fallback : fs.readFileSync(full, "utf8");
        edited.set(file, { lines: content.split(LINE_BREAK), end: content.includes(`${CARRIAGE_RETURN}${LINE_BREAK}`) ? CARRIAGE_RETURN : "" });
      }
      return edited.get(file);
    },
    save() {
      for (const [file, { lines }] of edited) fs.writeFileSync(path.join(root, file), lines.join(LINE_BREAK));
      return [...edited.keys()].sort();
    },
  };
}

/** The index of the row of `id` at `version` in the history `lines`. */
const rowAt = (lines, id, version) => lines.findIndex((line) => {
  const [rowId, rowVersion] = cells(line);
  return rowId === id && rowVersion === String(version);
});

/** Integer rows are content (written as 1), semver rows publications; 1.0.0 only when none. */
function create(root, folder, ids) {
  const project = required(root);
  const index = byId(project);
  const files = editing(root);
  const { lines, end } = historyIn(files);
  let fresh = false; // a system never published: its code debt is written from now on
  for (const id of new Set(ids)) {
    const record = index.get(id);
    if (!record) throw new Refusal(`no versioned record named "${id}"`);
    const rows = project.history.filter((row) => row.Id === id);
    if ((isSystem(record) ? rows.filter((row) => !SEMVER.test(row.Version)) : rows).length) throw new Refusal(`"${id}" already has history`);
    addRow(lines, null, rowOf(id, FIRST_VERSION, CREATED, NOT_BREAKING, folder, ""), end, HISTORY_FILE);
    if (isSystem(record) && !rows.length) {
      addRow(lines, null, rowOf(id, FIRST_SYSTEM_VERSION, CREATED, NOT_BREAKING, folder, ""), end, HISTORY_FILE);
      fresh = true;
    }
  }
  const changed = files.save();
  if (!fresh) return { changed };
  fs.writeFileSync(path.join(root, CODE_DEBT_FILE), jsonText(colourDebt(project)));
  return { changed: [...changed, CODE_DEBT_FILE].sort() };
}

/** The row is one version above the last, breaking: the record and its render go next. */
function remove(root, folder, ids) {
  const project = required(root);
  const files = editing(root);
  const { lines, end } = historyIn(files);
  for (const id of new Set(ids)) {
    if (id === SYSTEM_ID) throw new Refusal(`${SYSTEM_ID} cannot be removed`);
    const last = byVersion(rowsOf(project, id), false).at(-1);
    if (!last) throw new Refusal(`no history row of "${id}"`);
    addRow(lines, null, rowOf(id, last.parts[0] + 1, REMOVED, BREAKING, folder, ""), end, HISTORY_FILE);
  }
  return { changed: files.save() };
}

/** history.md as `files` edits it, written from its header when absent. */
const historyIn = (files) => files.editOf(HISTORY_FILE, HISTORY_HEADER);

/** `left` lists elements reached and not raised, with why. A refusal is thrown before any write. */
function bump(root, { task, change, breaking, created, removed, refs }) {
  const folder = withoutTrailingSeparators(path.posix.normalize(task));
  if (!folder.startsWith(TASKS_DIR)) throw new Refusal(`the task "${task}" must be a folder under ${TASKS_DIR}`);
  if (created) return create(root, folder, refs);
  if (removed) return remove(root, folder, refs);
  if (!change.trim() || CELL_BREAKERS.test(change)) throw new Refusal('the change must be one line without "|"');
  const project = required(root);
  const { unknown, ...report } = usages(project, refs);
  if (unknown) throw new Refusal(`no token or element named ${unknown.map((ref) => `"${ref}"`).join(", ")}`);

  const records = placed(project);
  // A wireframe or a journey names what it holds: it changes only when it is the one changed.
  const named = (ids) => ids.filter((id) => refs.includes(id));
  const reached = new Set([...report.elements, ...report.screens, ...named(report.wireframes), ...named(report.journeys), ...named(["brand", SYSTEM_ID])]);
  // A deprecated element follows a rename or a deletion: it cites the token, or uses what does.
  const cites = citations(project);
  const viaTokens = breaking ? usages(project, refs.filter((ref) => cites.has(tokenNameOf(project, ref)))) : { elements: [], screens: [] };
  const followed = new Set([...viaTokens.elements, ...viaTokens.screens]);
  const raised = new Map(); // id -> new version
  const left = [];
  const files = editing(root);
  const historyOf = () => historyIn(files);
  const verdicts = verdictRows(records);
  // A judged version is never edited in place: its verdicts would be read on the rework.
  const judged = (record) => ["ok", "revise"].includes(stateVerdict(verdicts, record)?.Verdict);
  for (const record of records.filter((each) => reached.has(fm(each).id))) {
    const { id } = fm(record);
    const held = fm(record).status === STATUS_DEPRECATED;
    const current = project.history.find((row) => row.Id === id && row.Version === fm(record).version);
    if (held && !followed.has(id)) left.push({ id, why: STATUS_DEPRECATED });
    else if (current?.Task === folder && !current.Fingerprint && !judged(record)) {
      // A sealed version is never edited, even in its own task.
      if (!breaking || current.Breaking === BREAKING) left.push({ id, why: ALREADY_RAISED });
      else {
        const { lines, end } = historyOf();
        lines[rowAt(lines, id, current.Version)] = `${rowOf(id, current.Version, `${current.Change}; ${change.trim()}`, BREAKING, folder, current.Fingerprint ?? "")}${end}`;
      }
    }
    else {
      if (!INTEGER_VERSION.test(fm(record).version ?? "")) throw new Refusal(`${record.file}: version "${fm(record).version}" is no integer`);
      const version = Number(fm(record).version) + 1;
      const { lines, end } = files.editOf(record.file);
      setFront(lines, "version", version, end, record.file);
      if (!held) setFront(lines, "status", "proposed", end, record.file);
      const history = historyOf();
      addRow(history.lines, null, rowOf(id, version, change.trim(), breaking ? BREAKING : NOT_BREAKING, folder, ""), history.end, HISTORY_FILE);
      raised.set(id, version);
    }
  }

  // Only the newest review naming a screen holds its pending rows: older rounds are closed.
  const reviews = records.filter((each) => fm(each).kind === REVIEW_KIND);
  const newest = (id) => newestOf(project, reviews.filter((review) => list(fm(review).screens).includes(id)));
  for (const [id, version] of raised) {
    const review = newest(id);
    if (!review) continue;
    const screen = records.find((each) => fm(each).id === id);
    const { lines, end } = files.editOf(review.file);
    for (const state of reviewStatesOf(screen)) addRow(lines, VERDICTS_HEADING, rowOf(id, state, version, "pending", ""), end, review.file);
  }

  return { changed: files.save(), left: left.sort((a, b) => (a.id < b.id ? -1 : 1)) };
}

/** A review with no row is older than any with one; of two equal, the one loaded later. */
function newestOf(project, reviews) {
  const rank = (review) => project.history.findLastIndex((row) => row.Id === fm(review).id);
  return reviews.reduce((best, review) => (best === undefined || rank(review) >= rank(best) ? review : best), undefined);
}

/** Raises the major when a task broke an element or `breaking` says so, else the minor. */
function publish(root, { breaking }) {
  const project = required(root);
  const last = byVersion(rowsOf(project, SYSTEM_ID), true).at(-1);
  if (!last) throw new Refusal(`${HISTORY_FILE} has no system row, write the first with bump --created system`);
  // Integer rows are the system's content, not publications.
  const publications = rowsOf(project, SYSTEM_ID).filter((row) => SEMVER.test(row.Version));
  const published = new Set(publications.flatMap((row) => taskList(row.Task)));
  const tasks = [...new Set(project.history.filter((row) => row.Id !== SYSTEM_ID || !SEMVER.test(row.Version)).map((row) => row.Task))].filter((task) => !published.has(task)).sort();
  if (!tasks.length) throw new Refusal("no unpublished task, nothing to publish");
  const broken = brokenTasks(project);
  const breaks = breaking || tasks.some((task) => broken.has(task));
  const [major, minor] = last.parts;
  const version = breaks ? `${major + 1}.0.0` : `${major}.${minor + 1}.0`;
  const files = editing(root);
  const { lines, end } = historyIn(files);
  addRow(lines, null, rowOf(SYSTEM_ID, version, PUBLISHED, breaks ? BREAKING : NOT_BREAKING, tasks.join(", "), ""), end, HISTORY_FILE);
  files.save();
  return { version, tasks };
}

/** First state of `record` with no ok verdict at its version, as `{state, verdict}`, or null. */
function unreviewedState(project, record) {
  const rows = verdictRows(placed(project));
  const states = reviewStatesOf(record);
  const decided = (state) => stateVerdict(rows, record, state)?.Verdict;
  const blocked = (states.length ? states : [undefined]).filter((each) => decided(each) !== OK);
  return blocked.length ? { state: blocked[0], verdict: decided(blocked[0]) } : null;
}

/** First screen state whose code is at its version and has no capture: `{state, file}`, or null. */
function uncapturedState(project, record) {
  const { kind, id, version, states, code } = fm(record);
  if (kind !== SCREEN || !list(code).some((link) => parseLink(link)?.version === version)) return null;
  const missing = list(states).find((state) => !fs.existsSync(path.join(project.root, path.dirname(record.file), `${id}.${state}@${version}.png`)));
  return missing === undefined ? null : { state: missing, file: `${record.folder}/${id}.${missing}@${version}.png` };
}

/** A journey is agreed in the conversation: no review judges it, so no verdict blocks it. */
const isAgreed = (record) => fm(record).kind === "journey";

/** Each element but a journey needs an ok verdict per state at its version, else a refusal. */
function validate(root, ids) {
  const project = required(root);
  const index = byId(project);
  const chosen = [...new Set(ids)].map((id) => {
    const record = index.get(id);
    if (!record || !(isReviewed(record) || isAgreed(record))) throw new Refusal(`no element named "${id}"`);
    if (fm(record).status === STATUS_DEPRECATED) throw new Refusal(`"${id}" is deprecated, nothing to validate`);
    const row = currentRow(project, record);
    if (!row) throw new Refusal(`"${id}" has no history row at its version ${fm(record).version}`);
    // A sealed version is never sealed again: an edit since would pass H8 without a raise.
    if (row.Fingerprint) throw new Refusal(`"${id}" version ${fm(record).version} is already validated, raise its version with bump to change it`);
    const unreviewed = isAgreed(record) ? null : unreviewedState(project, record);
    if (unreviewed !== null) {
      const where = `${unreviewed.state ? ` for state ${unreviewed.state}` : ""} at version ${fm(record).version}`;
      throw new Refusal(unreviewed.verdict === "revise" ? `"${id}" has a revise verdict${where}, change it first` : `"${id}" has no ok verdict${where}, review it first`);
    }
    const capture = uncapturedState(project, record);
    if (capture !== null) throw new Refusal(`${id}: ${capture.state} has no capture at ${capture.file}`);
    return record;
  });
  const files = editing(root);
  const history = historyIn(files);
  const validated = chosen.map((record) => {
    const { id, version } = fm(record);
    const { lines, end } = files.editOf(record.file);
    setFront(lines, "status", VALIDATED, end, record.file);
    const print = fingerprint(project, record);
    const at = rowAt(history.lines, id, version);
    const row = cells(history.lines[at]);
    history.lines[at] = `${rowOf(...COLUMNS.slice(0, -1).map((_, column) => row[column] ?? ""), print)}${history.end}`;
    return { id, version, fingerprint: print };
  });
  files.save();
  return { validated };
}

module.exports = { bump, publish, validate };
