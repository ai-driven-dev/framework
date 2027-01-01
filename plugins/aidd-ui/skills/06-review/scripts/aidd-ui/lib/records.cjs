// R1 to R20: the shape of each record and how records point at one another.
const fs = require("node:fs");
const path = require("node:path");
const { list, table } = require("./markdown.cjs");
const { checkOf, ERROR, WARNING, HISTORY_FILE } = require("./project.cjs");
const { breakpointsOf, STEPS_SECTION, PERSONA_SECTION, REVIEW_KIND, VERDICTS_SECTION, STATUS_DEPRECATED, SYSTEM_ID, AXIS_SEPARATOR, variantOf, IMPLEMENTED_KINDS, LEVELS, INTEGER_VERSION, SEMVER, problem, fm, isElement, isComponent, isSystem, belongs, readable, placed, byId, systemOf, reviewStatesOf, newestOf } = require("./model.cjs");

const STATUSES = ["proposed", "validated", STATUS_DEPRECATED];
const REVIEW_STATUSES = ["proposed", "validated"]; // R16: a review is never deprecated
const FORMAT = "1"; // the record format this validator reads
const ASSET_TYPES = ["icon", "image", "illustration"];
const VERDICTS = ["ok", "revise", "pending"];
const REVISE = "revise"; // a change asked for: it must say which
const NO_REPLACEMENT = "none";
const DEFAULT_STATE = "default";
const FOCUS_STATE = "focus"; // a component taking focus is driven by the keyboard
const KEYBOARD_SECTION = "Keyboard";
const SCREEN_KINDS = ["screen", "wireframe"]; // what a journey step names
const USAGE_SECTION = "Usage";
const DEPRECATION_SECTION = "Deprecation";
const BRAND_HEADINGS = ["Project", "Users", "Domain", "Personality and tone", "References", "Anti-references"];

const COMMON_KEYS = ["id", "kind"];
const VERSIONED_KEYS = ["status", "version"];
// What a brand or a system lacking one is told to write.
const DEFAULT_LINES = { status: "add status: proposed", version: "add version: 1" };
const COMPONENT_KEYS = [...VERSIONED_KEYS, "uses", "tokens", "variants", "states", "role"];
const KIND_KEYS = {
  system: [...VERSIONED_KEYS, "format", "platforms", "themes", "locales", "primitives", "code-roots", "ignore"],
  brand: VERSIONED_KEYS,
  atom: COMPONENT_KEYS,
  molecule: COMPONENT_KEYS,
  organism: COMPONENT_KEYS,
  screen: [...VERSIONED_KEYS, "uses", "tokens", "states", "breakpoints", "route"],
  journey: [...VERSIONED_KEYS, "persona"],
  wireframe: [...VERSIONED_KEYS, "uses", "states", "zones"],
  asset: [...VERSIONED_KEYS, "type", "file", "alt"],
  review: [...VERSIONED_KEYS, "scope", "screens"],
};
const AXIS_NAME = /^[a-z][a-z-]*$/;
const TAKEN_AXES = { state: "data-state shows the states", variant: "data-variant shows the bare variants", theme: "data-theme switches the token theme" };
const listWithOr = (values) => `${values.slice(0, -1).join(", ")} or ${values.at(-1)}`;
const isDeprecated = (record) => fm(record).status === STATUS_DEPRECATED;
const folderLabel = (folder) => (folder ? `${folder}/` : "aidd_docs/ui/");

function frontMatterProblems(project) {
  return project.records.flatMap((record) => record.problems.map((parse) => problem(record, `line ${parse.line}: ${parse.message}`, parse.fix, parse.excerpt)));
}

function kindProblems(project) {
  return readable(project).flatMap((record) => {
    const kind = fm(record).kind;
    if (kind === undefined) return [];
    if (!Object.hasOwn(KIND_KEYS, kind)) return [problem(record, `unknown kind "${kind}"`, `set kind to ${listWithOr(Object.keys(KIND_KEYS))}`, kind)];
    if (belongs(record.folder, kind)) return [];
    return [problem(record, `kind "${kind}" does not belong in ${folderLabel(record.folder)}`, "move it to the folder of its kind, or change its kind", kind)];
  });
}

/** What is wrong with an `axis=value` item of `variants`, as `{message, fix, excerpt}` or null. */
function variantProblem(item) {
  const { axis, value } = variantOf(item);
  if (Object.hasOwn(TAKEN_AXES, axis)) return { message: `variant "${item}": axis "${axis}" is taken, ${TAKEN_AXES[axis]}`, fix: "rename the axis", excerpt: item };
  if (!AXIS_NAME.test(axis)) return { message: `variant "${item}": axis "${axis}" must match ${AXIS_NAME.source.slice(1, -1)}`, fix: "name the axis in lowercase letters and hyphens", excerpt: item };
  return value ? null : { message: `variant "${item}": no value`, fix: "give the variant a value after =", excerpt: item };
}

function valueProblems(record) {
  const { status, type, kind } = fm(record);
  return [
    ...(status !== undefined && !STATUSES.includes(status) ? [{ message: `status "${status}" must be ${listWithOr(STATUSES)}`, fix: `set status to ${listWithOr(STATUSES)}`, excerpt: status }] : []),
    ...(kind === "asset" && type !== undefined && !ASSET_TYPES.includes(type) ? [{ message: `type "${type}" must be ${listWithOr(ASSET_TYPES)}`, fix: `set type to ${listWithOr(ASSET_TYPES)}`, excerpt: type }] : []),
    ...list(fm(record).variants).filter((item) => item.includes(AXIS_SEPARATOR)).map(variantProblem).filter(Boolean),
  ].map(({ message, fix, excerpt }) => problem(record, message, fix, excerpt));
}

function requiredKeyProblems(project) {
  const placedRecords = new Set(placed(project));
  return readable(project).flatMap((record) => {
    const keys = [...COMMON_KEYS, ...(placedRecords.has(record) ? KIND_KEYS[fm(record).kind] : [])];
    const fixes = ["brand", SYSTEM_ID].includes(fm(record).kind) ? DEFAULT_LINES : {};
    const missing = keys.filter((key) => !(key in fm(record))).map((key) => problem(record, `missing key "${key}"`, fixes[key] ?? `add the key "${key}" to the front matter`));
    return [...missing, ...(placedRecords.has(record) ? valueProblems(record) : [])];
  });
}

function identityProblems(project) {
  const index = byId(project);
  return readable(project).flatMap((record) => {
    const id = fm(record).id;
    if (id === undefined) return [];
    if (id !== record.name) return [problem(record, `id "${id}" differs from the file name "${record.name}"`, "make the id the file name", id)];
    const owner = index.get(id);
    return owner === record ? [] : [problem(record, `id "${id}" already belongs to ${owner.file}`, "give it an id no other record has", id)];
  });
}

function versionProblems(project) {
  const published = project.history.filter((row) => row.Id === SYSTEM_ID && !SEMVER.test(row.Version) && !INTEGER_VERSION.test(row.Version));
  return [
    ...placed(project).flatMap((record) => {
      const version = fm(record).version;
      return version === undefined || INTEGER_VERSION.test(version) ? [] : [problem(record, `version "${version}" must be an integer from 1`, "set version to an integer from 1", version)];
    }),
    ...published.map((row) => problem({ file: HISTORY_FILE }, `version "${row.Version}" of ${SYSTEM_ID} must be semver, such as 2.0.0`, "write the version as semver, such as 2.0.0", row.Version)),
  ];
}

function usesProblems(project) {
  const index = byId(project);
  return placed(project)
    .filter(isElement)
    .flatMap((record) =>
      list(fm(record).uses).flatMap((id) => {
        const used = index.get(id);
        if (!used) return [problem(record, `uses "${id}", which no record has`, "remove it from uses, or add the record", id)];
        if (used === record) return [problem(record, "uses itself", "remove its own id from uses")];
        const kind = fm(record).kind;
        const usedKind = fm(used).kind;
        return LEVELS[usedKind] <= LEVELS[kind] ? [] : [problem(record, `${kind} cannot use ${usedKind} "${id}"`, "use only elements of its own level or lower", id)];
      })
    );
}

function stateProblems(project) {
  return placed(project).flatMap((record) => {
    const states = list(fm(record).states);
    if (SCREEN_KINDS.includes(fm(record).kind)) return states.includes(DEFAULT_STATE) ? [] : [problem(record, `${fm(record).kind} lacks state "${DEFAULT_STATE}"`, `add "${DEFAULT_STATE}" to states`)];
    if (!isComponent(record)) return [];
    return [
      ...(states.includes(DEFAULT_STATE) ? [] : [problem(record, `component lacks state "${DEFAULT_STATE}"`, `add "${DEFAULT_STATE}" to states`)]),
      ...(states.includes(FOCUS_STATE) && !(KEYBOARD_SECTION in record.sections) ? [problem(record, `state "${FOCUS_STATE}" needs a "## ${KEYBOARD_SECTION}" section`, `add a "## ${KEYBOARD_SECTION}" section`)] : []),
    ];
  });
}

/** `code`, `design` and `platforms` belong to components and screens alone, assets being files. */
function implementationProblems(project) {
  const declared = list(systemOf(project) && fm(systemOf(project)).platforms);
  return placed(project).flatMap((record) => {
    const { kind } = fm(record);
    const wrong = (isSystem(record) ? ["code", "design"] : ["code", "design", "platforms"]).filter((key) => key in fm(record) && !IMPLEMENTED_KINDS.includes(kind));
    if (wrong.length) return wrong.map((key) => problem(record, `${key} is for components and screens, never ${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind}`, "remove it from the front matter", key));
    return list(fm(record).platforms)
      .filter((platform) => !declared.includes(platform))
      .map((platform) => problem(record, `platform "${platform}" is not in system.md`, "list a platform system.md declares, or declare it there", platform));
  });
}

function deprecatedProblems(project) {
  const index = byId(project);
  return placed(project)
    .filter((record) => isElement(record) && isDeprecated(record))
    .flatMap((record) => {
      const replacement = fm(record)["replaced-by"];
      if (replacement === undefined) return [problem(record, 'status deprecated needs "replaced-by"', `add "replaced-by" naming its replacement, or ${NO_REPLACEMENT}`)];
      if (replacement === NO_REPLACEMENT) {
        return DEPRECATION_SECTION in record.sections ? [] : [problem(record, `replaced-by none needs a "## ${DEPRECATION_SECTION}" section saying why`, `add a "## ${DEPRECATION_SECTION}" section saying why`)];
      }
      const target = index.get(replacement);
      if (!target) return [problem(record, `replaced-by "${replacement}", which no record has`, `point replaced-by at an existing record, or ${NO_REPLACEMENT}`, replacement)];
      return isDeprecated(target) ? [problem(record, `replaced-by "${replacement}" is deprecated too`, "point replaced-by at a record that is not deprecated", replacement)] : [];
    });
}

function deprecatedUseProblems(project) {
  const index = byId(project);
  return placed(project)
    .filter((record) => isElement(record) && !isDeprecated(record))
    .flatMap((record) =>
      list(fm(record).uses)
        .filter((id) => index.get(id) && isDeprecated(index.get(id)))
        .map((id) => problem(record, `uses "${id}", which is deprecated`, "use what replaces it instead", id))
    );
}

function breakpointProblems(project) {
  const system = systemOf(project);
  if (!system) return [];
  const declared = breakpointsOf(system);
  return placed(project)
    .filter((record) => fm(record).kind === "screen")
    .flatMap((record) =>
      list(fm(record).breakpoints)
        .filter((breakpoint) => !declared.includes(breakpoint))
        .map((breakpoint) => problem(record, `breakpoint "${breakpoint}" is not in system.md`, "use a breakpoint of system.md, or add it there", breakpoint))
    );
}

const screenIds = (project) => new Set(placed(project).filter((record) => SCREEN_KINDS.includes(fm(record).kind)).map((record) => fm(record).id));

function journeyProblems(project) {
  const screens = screenIds(project);
  return placed(project)
    .filter((record) => fm(record).kind === "journey")
    .flatMap((record) => [
      ...(PERSONA_SECTION in record.sections ? [] : [problem(record, `lacks "## ${PERSONA_SECTION}", describing who walks it`, `add a "## ${PERSONA_SECTION}" section describing the persona`)]),
      ...table(record.sections[STEPS_SECTION]).flatMap((row, index, rows) => [
        ...(screens.has(row.Screen) ? [] : [problem(record, `step ${index + 1} names screen "${row.Screen}", which no screen or wireframe has`, "name a screen or a wireframe that exists, or add a wireframe", row.Screen)]),
        ...(row.Action || index === rows.length - 1 ? [] : [problem(record, `step ${index + 1} has no action leading to the next`, "write the action in its Action cell")]),
      ]),
    ]);
}

function reviewProblems(project) {
  const index = byId(project);
  const reviews = placed(project).filter((record) => fm(record).kind === REVIEW_KIND);
  return reviews
    .flatMap((record) => {
      const rows = table(record.sections[VERDICTS_SECTION]);
      // A verdict judges one version: a row for an older one leaves the current one unreviewed.
      // Only the newest review naming a screen answers for it: older rounds are closed.
      const missing = list(fm(record).screens).filter((id) => newestOf(project, reviews.filter((each) => list(fm(each).screens).includes(id))) === record).flatMap((id) => {
        const screen = index.get(id);
        const version = screen && fm(screen).version;
        return (screen ? reviewStatesOf(screen) : [])
          .filter((state) => !rows.some((row) => row.Screen === id && row.State === state && row.Version === version))
          .map((state) => problem(record, `no verdict row for ${id} / ${state} at version ${version}`, `add a row for ${id} / ${state} at version ${version} to "## ${VERDICTS_SECTION}"`));
      });
      const verdicts = rows
        .filter((row) => !VERDICTS.includes(row.Verdict))
        .map((row) => problem(record, `verdict "${row.Verdict}" for ${row.Screen} / ${row.State} must be ${listWithOr(VERDICTS)}`, `set the verdict to ${listWithOr(VERDICTS)}`, row.Verdict));
      const silent = rows
        .filter((row) => row.Verdict === REVISE && !row.Comment)
        .map((row) => problem(record, `verdict "${REVISE}" for ${row.Screen} / ${row.State} has no comment`, "write what to change in the Comment cell"));
      return [...missing, ...verdicts, ...silent];
    });
}

function brandProblems(project) {
  return placed(project)
    .filter((record) => fm(record).kind === "brand")
    .flatMap((record) => BRAND_HEADINGS.filter((heading) => !(heading in record.sections)).map((heading) => problem(record, `lacks "## ${heading}"`, `add a "## ${heading}" section`)));
}

function assetProblems(project) {
  return placed(project)
    .filter((record) => fm(record).kind === "asset" && typeof fm(record).file === "string")
    .filter((record) => !fs.existsSync(path.join(project.root, path.dirname(record.file), fm(record).file)))
    .map((record) => problem(record, `file "${fm(record).file}" does not exist beside it`, "add the file beside the record, or correct file", fm(record).file));
}

function reviewStatusProblems(project) {
  return placed(project)
    .filter((record) => fm(record).kind === REVIEW_KIND)
    .filter((record) => STATUSES.includes(fm(record).status) && !REVIEW_STATUSES.includes(fm(record).status))
    .map((record) => problem(record, `status "${fm(record).status}" is for elements: reviews are ${listWithOr(REVIEW_STATUSES)}`, `set status to ${listWithOr(REVIEW_STATUSES)}`, fm(record).status));
}

function usageProblems(project) {
  return placed(project)
    .filter((record) => isComponent(record) && !(USAGE_SECTION in record.sections))
    .map((record) => problem(record, `lacks "## ${USAGE_SECTION}", saying when to use it and when not`, `add a "## ${USAGE_SECTION}" section saying when to use it and when not`));
}

/** A wireframe comes before the components it expects: one missing or deprecated informs. */
function expectedProblems(project) {
  const index = byId(project);
  return placed(project)
    .filter((record) => fm(record).kind === "wireframe")
    .flatMap((record) =>
      list(fm(record).uses)
        .filter((id) => !(index.has(id) && isComponent(index.get(id)) && !isDeprecated(index.get(id))))
        .map((id) => {
          const held = index.get(id);
          const found = held && isComponent(held)
            ? problem(record, `expects component "${id}", which is deprecated`, "expect what replaces it instead", id)
            : held
            ? problem(record, `expects component "${id}", which is ${/^[aeiou]/.test(fm(held).kind) ? "an" : "a"} ${fm(held).kind}, not a component`, "name a component, or the one the design system will add", id)
            : problem(record, `expects component "${id}", which the design system does not hold yet`, "add the component to the design system before a screen dresses this wireframe", id);
          return { ...found, severity: WARNING };
        })
    );
}

/** A screen without a wireframe warns; naming a record that is no wireframe errs. */
function wireframeProblems(project) {
  const index = byId(project);
  return placed(project)
    .filter((record) => fm(record).kind === "screen")
    .flatMap((record) => {
      const id = fm(record).wireframe;
      if (id === undefined) return [{ ...problem(record, "has no wireframe", "add wireframe: <id> naming the wireframe this screen dresses"), severity: WARNING }];
      const held = index.get(id);
      if (!held) return [problem(record, `wireframe "${id}" is no record`, "name a wireframe that exists, or add it", id)];
      const kind = fm(held).kind;
      return kind === "wireframe" ? [] : [problem(record, `wireframe "${id}" is ${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind}, not a wireframe`, "name a wireframe", id)];
    });
}

/** A screen draws its zones with the design system's components: one that names none warns, since a plain page may need none. */
function screenComponentProblems(project) {
  return placed(project)
    .filter((record) => fm(record).kind === "screen" && !list(fm(record).uses).length)
    .map((record) => ({ ...problem(record, "uses no component", "list in uses the components it shows, and draw its zones with them"), severity: WARNING }));
}

/** The one problem a system.md of another format earns: every rule would misread it. */
/** Null when the format is this one or not stated, which R3 names. */
function formatProblem(project) {
  const system = systemOf(project);
  const format = system && fm(system).format;
  return format === undefined || format === FORMAT ? null : { rule: "U3", severity: ERROR, ...problem(system, `format "${format}" is not ${FORMAT}, the one this validator reads`, `rewrite the design system for format ${FORMAT}`, format) };
}

const RULES = {
  R1: frontMatterProblems,
  R2: kindProblems,
  R3: requiredKeyProblems,
  R4: identityProblems,
  R5: versionProblems,
  R6: usesProblems,
  R7: stateProblems,
  R8: implementationProblems,
  R9: deprecatedProblems,
  R10: deprecatedUseProblems,
  R11: breakpointProblems,
  R12: journeyProblems,
  R13: reviewProblems,
  R14: brandProblems,
  R15: assetProblems,
  R16: reviewStatusProblems,
  R17: usageProblems,
  R18: expectedProblems,
  R19: wireframeProblems,
  R20: screenComponentProblems,
};

/** Every broken record rule, in rule order. */
const check = checkOf(RULES);

module.exports = { check, formatProblem };
