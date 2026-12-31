// A task's ui.md: the validated screens it builds, what their code must do, the components they reuse and the captures to save.
const fs = require("node:fs");
const path = require("node:path");
const { Refusal, required, UI_DIR } = require("./project.cjs");
const { list, table, LINE_BREAK } = require("./markdown.cjs");
const { fm, byId, captureLoadsOf } = require("./model.cjs");
const { parseLink, codeRoots, codeTokens } = require("./code.cjs");
const { cssFileOf } = require("./tokens.cjs");
const { VALIDATED } = require("./history.cjs");

const UI_FILE = "ui.md";
const SCREEN_KIND = "screen";
const RENDERS_DIR = "screens";
const LEAD = "Build each screen as its record and render show, reusing the components' code. A plan links each screen's record in the phase that builds it, and ends that phase with two tasks: set the record's `code` link to its version, then save each of its captures below. Load each state as its Load cell says, at a device scale of 1, with the project's test tools, else ask the person. Change nothing else in a record: a gap with the design goes back to the design.";

const NAME_THE_CODE = `Once built, name in \`${UI_DIR}/system.md\` what it does not name yet: the folders of the app's UI in \`code-roots\`, and its token file, if it has one, in \`code-tokens\`.`;

/** What the code owes the design system: to be named once it exists, then its token files at the design's values. */
function systemTasks(project) {
  const files = codeTokens(project).map((file) => `\`${file}\``).join(", ");
  return [...(codeRoots(project).length ? [] : [NAME_THE_CODE]), ...(files ? [`The app keeps its tokens in ${files}: give them the values of \`${cssFileOf(project)}\` in the phase of the first screen.`] : [])];
}

/** A markdown table of `header` and `rows`. */
const tableOf = (header, rows) => [header, header.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`);

/** The files a record's `code` links, each with its export and without its version, then the lowest version they implement. */
function codeOf(record) {
  const links = list(fm(record).code).map(parseLink).filter(Boolean);
  const where = links.map((link) => (link.name === null ? link.target : `${link.target}#${link.name}`)).join(", ");
  const versions = links.map((link) => Number(link.version)).filter(Number.isInteger);
  return { where, version: versions.length ? Math.min(...versions) : null };
}

/** What the code of a screen or component must do: create it, update it from the version it implements, or nothing when it is current. */
function stateOf(record) {
  const { where, version } = codeOf(record);
  if (!where) return { current: false, cell: "create" };
  if (version === Number(fm(record).version)) return { current: true, cell: `current: ${where}` };
  return { current: false, cell: `update from ${version}: ${where}` };
}

/** Whether a normalised path names a folder inside the project, never the project itself. */
const isInside = (folder) => folder !== "." && !folder.startsWith("..") && !path.posix.isAbsolute(folder);

/** The screens a `ui.md` lists: the first cell of each row of its first table. */
const listedScreens = (text) => table({ lines: text.split(LINE_BREAK) }).map((row) => row.Screen);

/** A file's text, empty when there is none: read in one step, so nothing is checked before it is used. */
function textOf(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

/** Writes `<folder>/ui.md` for the screens named, in the order named. Refuses a folder not inside the project, an id that is no screen, a screen not validated, and a `ui.md` already there that lists a screen not named, writing nothing. */
function handoff(root, task, ids) {
  const folder = path.posix.normalize(task).replace(/\/$/, "");
  if (!isInside(folder)) throw new Refusal(`"${task}" is no folder inside the project`);
  const file = `${folder}/${UI_FILE}`;
  const there = path.join(root, file);
  const kept = listedScreens(textOf(there)).find((id) => !ids.includes(id));
  if (kept) throw new Refusal(`${file} already holds "${kept}": hand off into the folder of your own task`);
  const project = required(root);
  const index = byId(project);
  const screens = ids.map((id) => {
    const record = index.get(id);
    if (!record || fm(record).kind !== SCREEN_KIND) throw new Refusal(`no screen "${id}"`);
    if (fm(record).status !== VALIDATED) throw new Refusal(`"${id}" is not validated: review it first`);
    return { id, record, version: fm(record).version, ...stateOf(record) };
  });
  const components = [...new Set(screens.flatMap(({ record }) => list(fm(record).uses)))].map((id) => {
    const record = index.get(id);
    return record ? [id, fm(record).version, stateOf(record).cell, record.file] : [id, "", "create", ""];
  });
  const captures = screens.filter((screen) => !screen.current).flatMap(({ id, record, version }) => {
    const loads = captureLoadsOf(record);
    return list(fm(record).states).map((state) => [id, state, `${UI_DIR}/${RENDERS_DIR}/${id}.${state}@${version}.png`, loads.get(state) ?? ""]);
  });
  const lines = [
    "# UI",
    "",
    ...[LEAD, ...systemTasks(project)].flatMap((paragraph) => [paragraph, ""]),
    ...tableOf(["Screen", "Version", "Route", "Code", "Record"], screens.map(({ id, record, version, cell }) => [id, version, fm(record).route ?? "", cell, record.file])),
    ...(components.length ? ["", ...tableOf(["Component", "Version", "Code", "Record"], components)] : []),
    ...(captures.length ? ["", ...tableOf(["Screen", "State", "Capture", "Load"], captures)] : []),
    "",
  ];
  fs.mkdirSync(path.join(root, folder), { recursive: true });
  fs.writeFileSync(there, lines.join("\n"));
  return { written: file, screens: ids };
}

module.exports = { handoff };
