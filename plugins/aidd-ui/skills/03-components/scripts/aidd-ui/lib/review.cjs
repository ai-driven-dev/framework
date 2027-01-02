// A review written from the showcase's copy: the verdicts a person gave, one row per state of each record.
const fs = require("node:fs");
const path = require("node:path");
const { Refusal, required, withoutTrailingSeparators, UI_DIR } = require("./project.cjs");
const { fm, byId, placed, verdictRows, reviewStatesOf, REVIEW_KIND, VERDICTS_SECTION } = require("./model.cjs");
const { TASKS_DIR, VALIDATED } = require("./history.cjs");
const { bump, rowOf, headerOf, CELL_BREAKERS, VERDICTS, REVISE } = require("./bump.cjs");

const REVIEWS_DIR = "reviews";
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*-review$/;
const FENCED = /^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;
const COLUMNS = ["Screen", "State", "Version", "Verdict", "Comment"];

/** The record entries of every copy in `text`, a later copy replacing an earlier one state by state; a set of variants is left out. */
function entriesOf(text) {
  const fenced = [...text.matchAll(FENCED)].map((block) => block[1]);
  const copies = (fenced.length ? fenced : [text]).map((part) => part.trim()).filter(Boolean);
  const byRecord = new Map();
  for (const one of copies) {
    let list;
    try {
      list = JSON.parse(one);
    } catch {
      list = null;
    }
    if (!Array.isArray(list)) throw new Refusal("the verdicts are not the showcase's copy: paste what its review panel copies");
    for (const entry of list) {
      if (entry?.set) continue;
      if (typeof entry?.record !== "string" || !Array.isArray(entry.verdicts)) throw new Refusal("the copy has the wrong shape: help review shows it");
      const { verdicts } = entry;
      if (!verdicts.every((each) => each && typeof each === "object")) throw new Refusal(`"${entry.record}" has a verdict that is not a state with a verdict`);
      const before = byRecord.get(entry.record);
      const same = before && Number(before.version) === Number(entry.version);
      const states = new Map([...(same ? before.verdicts : []), ...verdicts].map((each) => [each.state, each]));
      byRecord.set(entry.record, { ...entry, verdicts: [...states.values()] });
    }
  }
  return [...byRecord.values()];
}

/** The rows of one record's verdicts, a state per row in the record's order. Refuses what a person did not decide. */
function rowsOf(index, entry, held) {
  const record = index.get(entry.record);
  if (!record || fm(record).kind === REVIEW_KIND) throw new Refusal(`no record "${entry.record}"`);
  const { id, version } = fm(record);
  if (Number(entry.version) !== Number(version)) throw new Refusal(`"${id}" is at version ${version}, the verdicts are for ${entry.version}: show it and ask again`);
  if (held.some((row) => row.Screen === id && row.Version === String(version) && row.Verdict === REVISE)) throw new Refusal(`"${id}" holds a revise verdict at version ${version} in another review: raise it with bump first`);
  const states = reviewStatesOf(record);
  const given = new Map(entry.verdicts.map((each) => [each.state, each]));
  const foreign = [...given.keys()].find((state) => !states.includes(state));
  if (foreign !== undefined) throw new Refusal(`"${id}" has no state "${foreign}"`);
  const missing = states.filter((state) => !given.has(state));
  if (missing.length) throw new Refusal(`"${id}" has no verdict for ${missing.join(", ")}: ask before writing`);
  return states.map((state) => {
    const { verdict, comment } = given.get(state);
    const said = String(comment ?? "").split(CELL_BREAKERS).join(" ").trim();
    if (!VERDICTS.includes(verdict)) throw new Refusal(`"${id}" ${state} has the verdict "${verdict}": ok or revise`);
    if (verdict === REVISE && !said) throw new Refusal(`"${id}" ${state} is to revise with no comment: ask what to change`);
    return { id, state, version, verdict, said };
  });
}

/** The id asked, or the next free one after it, `-2`, then `-3`: free when no record, history row or file holds it. */
function freeId(root, project, index, asked) {
  const taken = (id) => index.has(id) || project.history.some((row) => row.Id === id) || fs.existsSync(path.join(root, UI_DIR, REVIEWS_DIR, `${id}.md`));
  for (let n = 1; ; n += 1) {
    const id = n === 1 ? asked : `${asked}-${n}`;
    if (!taken(id)) return id;
  }
}

/** Writes `reviews/<id>.md` from the copies in `text` and records it in the history. Every refusal comes before the write. */
function review(root, { task, id: asked, text }) {
  if (!ID.test(asked)) throw new Refusal(`the review id "${asked}" must end with -review, in lowercase words joined by hyphens`);
  const folder = withoutTrailingSeparators(path.posix.normalize(task));
  if (!folder.startsWith(TASKS_DIR)) throw new Refusal(`the task "${task}" must be a folder under ${TASKS_DIR}`);
  const project = required(root);
  const index = byId(project);
  const held = verdictRows(placed(project));
  const rows = entriesOf(text).flatMap((entry) => rowsOf(index, entry, held));
  if (!rows.length) throw new Refusal("no verdict to write: the copy holds no state of a record");
  const ids = [...new Set(rows.map((row) => row.id))];
  const id = freeId(root, project, index, asked);
  const file = `${UI_DIR}/${REVIEWS_DIR}/${id}.md`;
  const lines = [
    "---",
    `id: ${id}`,
    `kind: ${REVIEW_KIND}`,
    `status: ${VALIDATED}`,
    "version: 1",
    "scope: system",
    `screens: [${ids.join(", ")}]`,
    "---",
    "",
    `# ${id}`,
    "",
    `## ${VERDICTS_SECTION}`,
    "",
    ...headerOf(COLUMNS),
    ...rows.map((row) => rowOf(row.id, row.state, row.version, row.verdict, row.said)),
    "",
  ];
  const there = path.join(root, file);
  fs.mkdirSync(path.dirname(there), { recursive: true });
  fs.writeFileSync(there, lines.join("\n"));
  bump(root, { task: folder, created: true, refs: [id] });
  const sentBack = new Set(rows.filter((row) => row.verdict === REVISE).map((row) => row.id));
  return { written: file, ok: ids.filter((each) => !sentBack.has(each)), revise: ids.filter((each) => sentBack.has(each)) };
}

module.exports = { review };
