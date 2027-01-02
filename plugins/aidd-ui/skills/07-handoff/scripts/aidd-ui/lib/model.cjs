const { list, table } = require("./markdown.cjs");

const SYSTEM_ID = "system";
const STEPS_SECTION = "Steps";
const PERSONA_SECTION = "Persona";
const REVIEW_KIND = "review";
const VERDICTS_SECTION = "Verdicts";
const VERDICT_PRIORITY = ["revise", "ok", "pending"];
const STATUS_DEPRECATED = "deprecated";
const BREAKING = "yes"; // a history row's Breaking cell
const NOT_BREAKING = "no";
const BREAKING_VALUES = [BREAKING, NOT_BREAKING];
const BREAKPOINTS_SECTION = "Breakpoints";
const CAPTURE_SECTION = "Capture";
const CAPTURE_BULLET = /^[-*]\s+([^:]+?):\s*(\S.*)$/; // `- <state>: <what loads it>`
const FOLDER_KINDS = {
  "": ["system", "brand"],
  components: ["atom", "molecule", "organism"],
  screens: ["screen"],
  journeys: ["journey"],
  wireframes: ["wireframe"],
  assets: ["asset"],
  reviews: ["review"],
};
const COMPONENT_KINDS = FOLDER_KINDS.components;
const IMPLEMENTED_KINDS = [...COMPONENT_KINDS, "screen"];
const TOKENED_KINDS = IMPLEMENTED_KINDS; // components and screens cite the tokens their render uses
// An element uses its own level or lower.
const LEVELS = { asset: 0, atom: 1, molecule: 2, organism: 3, screen: 4 };

const VARIANT_AXIS = "variant"; // a bare item of `variants`, shown by data-variant
const AXIS_SEPARATOR = "=";

const INTEGER_VERSION = /^[1-9]\d*$/;
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

/** A problem of a record: `message` what is wrong, `fix` what clears it, `excerpt` the text. */
const problem = (record, message, fix, excerpt) => ({ file: record.file, message, fix, ...(excerpt === undefined ? {} : { excerpt }) });
const fm = (record) => record.frontMatter;
const isElement = (record) => Object.hasOwn(LEVELS, fm(record).kind);
/** Whether `kind` belongs in `folder`: own keys only, so `constructor` names no folder. */
const belongs = (folder, kind) => Object.hasOwn(FOLDER_KINDS, folder) && FOLDER_KINDS[folder].includes(kind);
const isComponent = (record) => COMPONENT_KINDS.includes(fm(record).kind);

/** The verdict rows of every review among `records`, in record order. */
const verdictRows = (records) => records.filter((record) => fm(record).kind === REVIEW_KIND).flatMap((record) => table(record.sections[VERDICTS_SECTION]));

/** What loads each state of a screen's capture, by state: the bullets of its `## Capture` section. */
function captureLoadsOf(record) {
  const bullets = (record.sections[CAPTURE_SECTION]?.lines ?? []).map((line) => line.trim().match(CAPTURE_BULLET)).filter(Boolean);
  return new Map(bullets.map(([, state, load]) => [state, load]));
}

/** The row that decides a state of `record` at its version, or undefined; with no `state`, any. */
function stateVerdict(rows, record, state) {
  const here = rows.filter((row) => row.Screen === fm(record).id && row.Version === String(fm(record).version) && (state === undefined || row.State === state));
  return VERDICT_PRIORITY.map((verdict) => here.findLast((row) => row.Verdict === verdict)).find(Boolean);
}

/** The records the other rules can read: a file without front matter is R1's alone. */
const readable = (project) => project.records.filter((record) => record.hasFrontMatter);

/** Readable records whose kind is known and in its folder: kind rules read only those. */
const placed = (project) => readable(project).filter((record) => belongs(record.folder, fm(record).kind));

/** The first record holding each id, in load order. */
function byId(project) {
  const index = new Map();
  for (const record of readable(project)) if (fm(record).id && !index.has(fm(record).id)) index.set(fm(record).id, record);
  return index;
}

/** The tokens a record and the elements it uses declare: what its render may show. */
function tokensUsedBy(index, record) {
  const seen = new Set();
  const visit = (each) => {
    if (seen.has(each)) return;
    seen.add(each);
    for (const id of list(fm(each).uses)) if (index.has(id)) visit(index.get(id));
  };
  visit(record);
  return [...new Set([...seen].flatMap((each) => list(fm(each).tokens)))];
}

/** A `variants` item as its axis and value: `axis=value`, or a bare value on the `variant` axis. */
function variantOf(item) {
  const at = item.indexOf(AXIS_SEPARATOR);
  return at < 0 ? { axis: VARIANT_AXIS, value: item } : { axis: item.slice(0, at), value: item.slice(at + 1) };
}

/** The rows of the system's `## Breakpoints` table, `Name` and `Query`: the only place declared. */
const breakpointRows = (system) => table(system?.sections[BREAKPOINTS_SECTION]);
const breakpointsOf = (system) => breakpointRows(system).map((row) => row.Name);

const systemOf = (project) => readable(project).find((record) => fm(record).kind === SYSTEM_ID);
const isSystem = (record) => fm(record).kind === SYSTEM_ID;

const DEFAULT_STATE = "default";
/** A brand, system or asset has no states of its own: a review gives it one verdict. */
const isJudgedWhole = (record) => ["brand", SYSTEM_ID, "asset"].includes(fm(record).kind);
/** The states a review judges for a record: one `default` when judged whole, else its own. */
const reviewStatesOf = (record) => (isJudgedWhole(record) ? [DEFAULT_STATE] : list(fm(record).states));

/** A review with no row is older than any with one; of two equal, the one loaded later. */
function newestOf(project, reviews) {
  const rank = (review) => project.history.findLastIndex((row) => row.Id === fm(review).id);
  return reviews.reduce((best, review) => (best === undefined || rank(review) >= rank(best) ? review : best), undefined);
}

module.exports = { BREAKPOINTS_SECTION, captureLoadsOf, breakpointRows, breakpointsOf, SYSTEM_ID, STEPS_SECTION, PERSONA_SECTION, REVIEW_KIND, VERDICTS_SECTION, verdictRows, stateVerdict, STATUS_DEPRECATED, BREAKING, NOT_BREAKING, BREAKING_VALUES, AXIS_SEPARATOR, variantOf, COMPONENT_KINDS, IMPLEMENTED_KINDS, TOKENED_KINDS, LEVELS, INTEGER_VERSION, SEMVER, problem, fm, isElement, isComponent, isSystem, belongs, isJudgedWhole, readable, placed, byId, systemOf, tokensUsedBy, reviewStatesOf, newestOf };
