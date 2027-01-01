// Pure: the showcase draws from these, nothing here reads a file.
const { fm, stateVerdict, reviewStatesOf, REVIEW_KIND } = require("./model.cjs");

// Display order: what a journey strings together comes last.
const STEPS = ["identity", "foundations", "components", "screens", "journeys"];
const CATEGORIES = ["input", "action", "display", "navigation", "group", "asset"];
const FALLBACK_STEP = "identity";
const FALLBACK_CATEGORY = "group";

const STEP_OF_KIND = { journey: "journeys", brand: "identity", system: "foundations", atom: "components", molecule: "components", organism: "components", asset: "components", wireframe: "screens", screen: "screens" };

const ROLES = {
  input: ["textbox", "searchbox", "search", "combobox", "listbox", "option", "radiogroup", "radio", "checkbox", "switch", "slider", "spinbutton"],
  action: ["button", "link", "menuitem"],
  display: ["status", "alert", "img", "figure", "list", "listitem", "table", "grid", "row", "cell", "progressbar", "meter", "tooltip", "note", "heading", "article", "feed", "log", "timer"],
  navigation: ["navigation", "tablist", "tab", "menu", "menubar", "tree", "treegrid", "toolbar", "banner", "contentinfo"],
};

/** The step that holds a record, by its kind. */
const stepOf = (record) => STEP_OF_KIND[fm(record).kind] ?? FALLBACK_STEP;

/** The category an element shows under: an asset's kind, else its ARIA role, `group` for none. */
function categoryOf(record) {
  if (fm(record).kind === "asset") return "asset";
  const role = String(fm(record).role ?? "").trim().toLowerCase();
  return Object.keys(ROLES).find((category) => ROLES[category].includes(role)) ?? FALLBACK_CATEGORY;
}

/** The step of a set of variants: that of its first variant's first file path, else `identity`. */
function setStepOf(set) {
  const first = set.variants?.[0]?.files?.[0]?.path ?? "";
  if (/^(wireframes|screens)\//.test(first)) return "screens";
  if (first.startsWith("components/")) return "components";
  if (first === "system.md" || first.startsWith("tokens.")) return "foundations";
  return FALLBACK_STEP;
}

/** The states of a record with no ok or revise at its current version, in record order. */
const awaitingOf = (rows, record) => reviewStatesOf(record).filter((state) => {
  const now = stateVerdict(rows, record, state);
  return !now || (now.Verdict !== "ok" && now.Verdict !== "revise");
});

/** The ids still proposed, sorted: a review judges and is never judged, a sketch a screen dresses is judged with it. */
function leftToJudge(records) {
  const dressed = new Set(records.map((record) => fm(record).wireframe).filter(Boolean));
  return records.map(fm).filter(({ id, kind, status }) => status === "proposed" && kind !== REVIEW_KIND && !dressed.has(id)).map(({ id }) => id).sort();
}

module.exports = { STEPS, CATEGORIES, stepOf, categoryOf, setStepOf, awaitingOf, leftToJudge };
