// Composite values are checked for presence only, and reach tokens.css as raw CSS alone.
const fs = require("node:fs");
const nodePath = require("node:path");
const { list } = require("./markdown.cjs");
const { placed, systemOf, breakpointsOf, isElement, TOKENED_KINDS } = require("./model.cjs");
const { text, checkOf, besideTokens, RESOLVER_FILE, CSS_FILE, ENGINE_REF } = require("./project.cjs");
const { weakFocusOf, NON_TEXT_RATIO } = require("./charte.cjs");
const { MODIFIERS, RESOLVER_VERSION, MEDIA_EXTENSION, MIN_THEMES_FOR_MODIFIER, orderRef, resolverOfProject } = require("./resolver.cjs");
const { FONT_WEIGHTS, RAW_CSS_EXTENSION, VAR_REFERENCE, render, customProperty, citedBy, loopOf, declarationsOf, layered, contextsOf, resolved } = require("./css.cjs");

const RESERVED_KEYS = ["$value", "$type", "$description", "$extensions", "$deprecated", "$extends", "$schema"];
const ROOT_KEY = "$root"; // a stated limit: a group's own token is a named child here
const PROPERTY_PREFIX = "$";
const PATH_SEPARATOR = ".";
const [THEME_MODIFIER, PLATFORM_MODIFIER, BREAKPOINT_MODIFIER] = MODIFIERS;
const MISSING = "missing";
const QUERY = "Query";
const NOT_JSON = "not JSON";
const BASE_THEME = "base";
const BASE_CONTEXT = ""; // the key of `resolvedValues` for the base
const RUN_TOKENS = `run node ${ENGINE_REF} tokens`; // what rewrites the Resolver and the stylesheet

const PRIMITIVE_TYPES = ["color", "dimension", "fontFamily", "fontWeight", "duration", "cubicBezier", "number"];
const COMPOSITE_TYPES = ["strokeStyle", "border", "transition", "shadow", "gradient", "typography"];
const TYPES = [...PRIMITIVE_TYPES, ...COMPOSITE_TYPES];
const COLOR_SPACES = ["srgb", "srgb-linear", "hsl", "hwb", "lab", "lch", "oklab", "oklch", "display-p3", "a98-rgb", "prophoto-rgb", "rec2020", "xyz-d65", "xyz-d50"];
const COLOR_COMPONENTS = 3;
const NO_COMPONENT = "none";
const DIMENSION_UNITS = ["px", "rem"];
const DURATION_UNITS = ["ms", "s"];
const FONT_WEIGHT_MIN = 1;
const FONT_WEIGHT_MAX = 1000;
const BEZIER_POINTS = 4;
const BEZIER_X_INDEXES = [0, 2];

const FORBIDDEN_IN_NAME = /[{}.]/;
const ALIAS = /^\{([^{}]+)\}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const childKeys = (node) => Object.keys(node).filter((key) => !key.startsWith(PROPERTY_PREFIX));
const aliasOf = (value) => (typeof value === "string" ? ALIAS.exec(value)?.[1] : undefined);

/** Every token and group of the tree, each with its path and the closest group `$type`. */
function collect(node, path, groupType, found) {
  for (const key of Object.keys(node)) {
    const child = node[key];
    const childPath = [...path, key];
    if (key.startsWith(PROPERTY_PREFIX)) {
      if (key === ROOT_KEY) found.badNames.push({ path: childPath.join(PATH_SEPARATOR), message: `"${ROOT_KEY}" is not supported, name the token`, fix: `give the token a name instead of ${ROOT_KEY}` });
      else if (!RESERVED_KEYS.includes(key)) found.badNames.push({ path: childPath.join(PATH_SEPARATOR), message: `"${key}" is not a reserved key`, fix: "use a reserved key, or drop the $ from its name" });
      continue;
    }
    if (isObject(child) && "$value" in child && childKeys(child).some((name) => isObject(child[name]))) found.badNames.push({ path: childPath.join(PATH_SEPARATOR), message: "a token never contains tokens, name them beside it", fix: "move the inner tokens beside it" });
    if (FORBIDDEN_IN_NAME.test(key)) found.badNames.push({ path: childPath.join(PATH_SEPARATOR), message: 'a name never holds ".", "{" or "}"', fix: 'rename it without ".", "{" or "}"' });
    if (!isObject(child)) continue;
    const name = childPath.join(PATH_SEPARATOR);
    if ("$value" in child || childKeys(child).length === 0) found.tokens.set(name, { path: childPath, node: child, groupType });
    else {
      found.groups.add(name);
      collect(child, childPath, child.$type ?? groupType, found);
    }
  }
  return found;
}

const emptyTree = () => ({ tokens: new Map(), groups: new Set(), badNames: [] });

/** Null when unreadable, which the loader reports. */
function readJson(project, file) {
  if (!fs.existsSync(nodePath.join(project.root, file))) return { problem: MISSING };
  const source = text(project, file);
  if (source === null) return { problem: null };
  try {
    const value = JSON.parse(source);
    return isObject(value) ? { value } : { problem: NOT_JSON };
  } catch {
    return { problem: NOT_JSON };
  }
}

/** A token file's tree: its tokens, groups and bad names, or why it cannot be read. */
function readTree(project, file) {
  const json = readJson(project, file);
  return json.value ? collect(json.value, [], json.value.$type, emptyTree()) : { ...emptyTree(), unusable: true, problem: json.problem };
}

/** tokens.json's tree, read once per run. */
function read(project) {
  project.tokenTree ??= readTree(project, project.tokensFile);
  return project.tokenTree;
}

/** A token's raw CSS value when it carries one: DTCG has no form for it, so no type or shape. */
const rawCssOf = (token) => token.node.$extensions?.[RAW_CSS_EXTENSION];
const isRaw = (token) => rawCssOf(token) !== undefined;

/** A token's `$type`: own, else its alias target's, else its group's; a cycle stops there. */
function typeOf(tree, token, seen = new Set()) {
  if (token.node.$type !== undefined) return token.node.$type;
  const target = tree.tokens.get(aliasOf(token.node.$value));
  if (!target || seen.has(target)) return token.groupType;
  seen.add(token);
  return typeOf(tree, target, seen);
}

/** Whether following aliases from `value` comes back to the token `name`. */
function loopsBack(tree, value, name) {
  const seen = new Set();
  for (let target = aliasOf(value); tree.tokens.has(target) && !seen.has(target); target = aliasOf(tree.tokens.get(target).node.$value)) {
    if (target === name) return true;
    seen.add(target);
  }
  return false;
}

/** A value's problem as `{message, fix}`. */
const bad = (message, fix) => ({ message, fix });

function colorProblem(value) {
  if (!isObject(value)) return bad("a color is {colorSpace, components, alpha?, hex?}", "write the colour as {colorSpace, components}");
  if (!COLOR_SPACES.includes(value.colorSpace)) return bad(`colorSpace "${value.colorSpace}" is not a DTCG colour space`, "use a DTCG colour space, such as srgb");
  const components = value.components;
  if (!Array.isArray(components) || components.length !== COLOR_COMPONENTS || !components.every((part) => isNumber(part) || part === NO_COMPONENT)) {
    return bad('components must be three numbers or "none"', 'give three numbers, or "none"');
  }
  if (value.alpha !== undefined && !(isNumber(value.alpha) && value.alpha >= 0 && value.alpha <= 1)) return bad("alpha must be a number in 0..1", "set alpha to a number from 0 to 1");
  if (value.hex !== undefined && !HEX.test(value.hex)) return bad(`hex "${value.hex}" must be # and six hex digits`, "write hex as # and six hex digits");
  return null;
}

function measureProblem(value, units) {
  if (!isObject(value) || !isNumber(value.value)) return bad(`a measure is {value: number, unit: ${units.join(" or ")}}`, `write it as a number and a unit of ${units.join(" or ")}`);
  return units.includes(value.unit) ? null : bad(`unit "${value.unit}" must be ${units.join(" or ")}`, `set the unit to ${units.join(" or ")}`);
}

function fontWeightProblem(value) {
  if (isNumber(value) && value >= FONT_WEIGHT_MIN && value <= FONT_WEIGHT_MAX) return null;
  if (typeof value === "string" && Object.hasOwn(FONT_WEIGHTS, value)) return null;
  return bad(`fontWeight ${JSON.stringify(value)} must be 1 to 1000 or a keyword`, "use a number from 1 to 1000, or a weight keyword");
}

function cubicBezierProblem(value) {
  const valid = Array.isArray(value) && value.length === BEZIER_POINTS && value.every(isNumber) && BEZIER_X_INDEXES.every((index) => value[index] >= 0 && value[index] <= 1);
  return valid ? null : bad("cubicBezier needs four numbers, x in 0..1", "give four numbers, the two x ones from 0 to 1");
}

function fontFamilyProblem(value) {
  const valid = typeof value === "string" || (Array.isArray(value) && value.length > 0 && value.every((name) => typeof name === "string"));
  if (!valid) return bad("fontFamily is a name or a list of names", "write a name, or a list of names");
  // The stylesheet quotes a name itself: a quoted one comes out doubled and CSS drops the stack.
  const quoted = [value].flat().find((name) => /["']/.test(name));
  if (quoted !== undefined) return bad(`fontFamily ${JSON.stringify(quoted)} carries its own quotes, which CSS doubles`, `write it bare, as ${JSON.stringify(quoted.replace(/["']/g, ""))}`);
  // A name holding commas is a stack written as one string: CSS quotes it and finds no such family.
  const joined = [value].flat().find((name) => name.includes(","));
  if (joined === undefined) return null;
  const names = joined.split(",").map((name) => name.trim());
  return bad(`fontFamily ${JSON.stringify(joined)} is one name, which CSS finds nowhere`, `write it as the list ${JSON.stringify(names)}`);
}

const SHAPES = {
  color: colorProblem,
  dimension: (value) => measureProblem(value, DIMENSION_UNITS),
  duration: (value) => measureProblem(value, DURATION_UNITS),
  fontWeight: fontWeightProblem,
  cubicBezier: cubicBezierProblem,
  fontFamily: fontFamilyProblem,
  number: (value) => (isNumber(value) ? null : bad("a number token holds a number", "give it a number")),
};

/** What is wrong with a `type` value, `{message, fix}` or null; aliases and composites pass. */
const shapeProblem = (type, value) => (aliasOf(value) !== undefined || !SHAPES[type] ? null : SHAPES[type](value));

const tokenProblem = (project, file = project.tokensFile) => (path, message, fix, excerpt = path) => ({ file, message: `${path}: ${message}`, fix, excerpt });
/** Every token's CSS custom property. */
const propertiesOf = (tree) => new Set([...tree.tokens.keys()].map(customProperty));

/** Without tokens.json and without a component or a screen, nothing needs a token yet. */
const awaitsElements = (tree, project) => tree.problem === MISSING && !placed(project).some(isElement);

function jsonProblems(tree, project) {
  if (!tree.problem || awaitsElements(tree, project)) return [];
  const fix = tree.problem === MISSING ? `write tokens.json by hand, or run node ${ENGINE_REF} extract` : "make tokens.json a JSON object";
  return [{ file: project.tokensFile, message: tree.problem, fix }];
}

function nameProblems(tree, project) {
  const at = tokenProblem(project);
  return tree.badNames.map((each) => at(each.path, each.message, each.fix));
}

function typeProblems(tree, project) {
  const at = tokenProblem(project);
  return [...tree.tokens].flatMap(([name, token]) => {
    if (isRaw(token)) return typeof rawCssOf(token) === "string" && rawCssOf(token).trim() ? [] : [at(name, `${RAW_CSS_EXTENSION} must be a CSS value`, `give ${RAW_CSS_EXTENSION} a CSS value`)];
    if (!("$value" in token.node)) return [at(name, "no $value", "add a $value")];
    // T5 names the broken alias.
    if (aliasProblem(tree, token.node.$value, undefined, name)) return [];
    const type = typeOf(tree, token);
    if (type === undefined) return [at(name, "no $type on it, its alias or a parent group", "add a $type to it, or to a parent group")];
    return TYPES.includes(type) ? [] : [at(name, `$type "${type}" is not a DTCG type`, "set $type to a DTCG type")];
  });
}

function shapeProblems(tree, project) {
  const at = tokenProblem(project);
  return [...tree.tokens].flatMap(([name, token]) => {
    const found = "$value" in token.node && !isRaw(token) ? shapeProblem(typeOf(tree, token), token.node.$value) : null;
    return found ? [at(name, found.message, found.fix)] : [];
  });
}

function aliasProblem(tree, value, type, name) {
  const target = aliasOf(value);
  if (target === undefined) return null;
  if (!tree.tokens.has(target)) return tree.groups.has(target) ? bad(`alias {${target}} names a group, not a token`, "point the alias at a token, not a group") : bad(`alias {${target}} names no token`, "point the alias at a token that exists");
  if (name !== undefined && loopsBack(tree, value, name)) return bad(`alias {${target}} loops back to ${name}`, "break the loop: point the alias at a token that does not lead back");
  const targetType = typeOf(tree, tree.tokens.get(target));
  return type === undefined || targetType === undefined || targetType === type ? null : bad(`alias {${target}} is a ${targetType}, not a ${type}`, `point the alias at a ${type} token`);
}

function aliasProblems(tree, project) {
  const at = tokenProblem(project);
  return [...tree.tokens].flatMap(([name, token]) => {
    const found = aliasProblem(tree, token.node.$value, token.node.$type ?? token.groupType, name);
    return found ? [at(name, found.message, found.fix)] : [];
  });
}

const resolverFileOf = (project) => besideTokens(project, RESOLVER_FILE);
/** The generated stylesheet beside tokens.json, project-relative. */
const cssFileOf = (project) => besideTokens(project, CSS_FILE);

const applies = (resolver, modifier) => (resolver.resolutionOrder ?? []).some((step) => step?.$ref === orderRef(modifier));

function contextFiles(name, sources, file, problems) {
  const refs = (Array.isArray(sources) ? sources : []).map((source) => source?.$ref);
  if (refs.some((ref) => typeof ref !== "string")) problems.push({ file, message: `context "${name}": each source is {"$ref": "<file>"}`, fix: RUN_TOKENS, excerpt: name });
  return refs.filter((ref) => typeof ref === "string").map((ref) => nodePath.posix.join(nodePath.posix.dirname(file), ref));
}

function resolverBaseProblems(resolver, project, file) {
  const at = (message) => ({ file, message, fix: RUN_TOKENS });
  const holdsTokens = Object.values(isObject(resolver.sets) ? resolver.sets : {}).some((set) => (set?.sources ?? []).some((source) => source?.$ref === nodePath.posix.basename(project.tokensFile)));
  return [...(resolver.version !== RESOLVER_VERSION ? [at(`version must be "${RESOLVER_VERSION}"`)] : []), ...(holdsTokens ? [] : [at(`no set holds ${nodePath.posix.basename(project.tokensFile)}`)])];
}

/** A theme's modifier is needed from two on; a platform's is optional. */
const themeKind = (project) => {
  const names = list(systemOf(project)?.frontMatter.themes);
  return { modifier: THEME_MODIFIER, names, required: names.length >= MIN_THEMES_FOR_MODIFIER, region: "themed" };
};
const platformKind = (project) => ({ modifier: PLATFORM_MODIFIER, names: list(systemOf(project)?.frontMatter.platforms), required: false, region: "platform" });

/** A modifier whose contexts are the names system.md declares, each a `$ref` list. */
function namedContexts(resolver, { modifier: key, names, required }, file) {
  const at = (message, excerpt) => ({ file, message, fix: RUN_TOKENS, ...(excerpt === undefined ? {} : { excerpt }) });
  const problems = [];
  const modifier = resolver.modifiers?.[key];
  if (modifier === undefined && !required) return { problems, contexts: {} };
  if (!isObject(modifier) || !isObject(modifier.contexts)) return { problems: [at(`no "${key}" modifier with contexts`)], contexts: {} };
  if (!applies(resolver, key)) problems.push(at(`resolutionOrder never applies ${orderRef(key)}`));
  if (modifier.default !== names[0]) problems.push(at(`the ${key} modifier's default must be "${names[0]}", the first ${key} in system.md`));
  for (const name of names) if (!Object.hasOwn(modifier.contexts, name)) problems.push(at(`no context for ${key} "${name}"`, name));
  const contexts = {};
  for (const [name, sources] of Object.entries(modifier.contexts)) {
    if (!names.includes(name)) problems.push(at(`context "${name}" is not a ${key} in system.md`, name));
    if (name === names[0] && Array.isArray(sources) && sources.length) problems.push(at(`context "${name}" is the base, held by tokens.json: it lists no source`, name));
    contexts[name] = contextFiles(name, sources, file, problems);
  }
  return { problems, contexts };
}

/** The default is tokens.json's context: no source, no query; others sit in the extension. */
function breakpointContexts(resolver, breakpoints, file) {
  const at = (message, excerpt, fix = RUN_TOKENS) => ({ file, message, fix, ...(excerpt === undefined ? {} : { excerpt }) });
  const modifier = resolver.modifiers?.[BREAKPOINT_MODIFIER];
  if (modifier === undefined) return { problems: [], contexts: [] };
  if (!isObject(modifier) || !isObject(modifier.contexts)) return { problems: [at(`no "${BREAKPOINT_MODIFIER}" modifier with contexts`)], contexts: [] };
  const problems = [];
  if (!applies(resolver, BREAKPOINT_MODIFIER)) problems.push(at(`resolutionOrder never applies ${orderRef(BREAKPOINT_MODIFIER)}`));
  if (!Object.hasOwn(modifier.contexts, modifier.default)) return { problems: [...problems, at("the breakpoint modifier's default must name the context tokens.json holds")], contexts: [] };
  const extension = modifier.$extensions?.[MEDIA_EXTENSION];
  const queries = isObject(extension) ? extension : {};
  for (const name of Object.keys(queries)) if (name === modifier.default || !Object.hasOwn(modifier.contexts, name)) problems.push(at(`${MEDIA_EXTENSION} "${name}" names no context outside the default`, name));
  // The default writes no block, so it has no place in the order.
  const listed = Object.keys(modifier.contexts).filter((name) => name !== modifier.default && breakpoints.includes(name));
  const expected = breakpoints.filter((name) => listed.includes(name));
  if (listed.join() !== expected.join()) problems.push(at(`breakpoint contexts ${listed.join(", ")} must follow system.md, ${expected.join(", ")}: the order of the @media blocks decides which value wins`));
  const contexts = [];
  for (const [breakpoint, sources] of Object.entries(modifier.contexts)) {
    if (!breakpoints.includes(breakpoint)) problems.push(at(`context "${breakpoint}" is not a breakpoint in system.md`, breakpoint));
    if (breakpoint === modifier.default) {
      if (Array.isArray(sources) && sources.length) problems.push(at(`context "${breakpoint}" is the default, held by tokens.json: it lists no source`, breakpoint));
      continue;
    }
    const media = queries[breakpoint];
    if (typeof media !== "string" || !media.trim()) problems.push(at(`context "${breakpoint}" has no media string: give it a ${QUERY} in system.md, then run the engine's tokens command`, breakpoint, `give it a ${QUERY} in system.md, then ${RUN_TOKENS}`));
    contexts.push({ breakpoint, media, files: contextFiles(breakpoint, sources, file, problems) });
  }
  return { problems, contexts };
}

/** What keeps raw CSS from the stylesheet: empty, or a `var()` naming no token. */
function rawValueProblems(token, names) {
  const raw = rawCssOf(token);
  if (typeof raw !== "string" || !raw.trim()) return [bad(`${RAW_CSS_EXTENSION} must be a CSS value`, `give ${RAW_CSS_EXTENSION} a CSS value`)];
  return [...raw.matchAll(VAR_REFERENCE)].filter((match) => !names.has(match[1])).map((match) => bad(`var(${match[1]}) names no token`, "cite a token that exists, or add the token"));
}

function redefinitionProblems(tree, project, owner, file) {
  const themed = readTree(project, file);
  if (themed.unusable) return themed.problem ? [{ file, message: themed.problem, fix: themed.problem === MISSING ? RUN_TOKENS : "make it a JSON object" }] : [];
  const at = tokenProblem(project, file);
  const names = propertiesOf(tree);
  return [...themed.tokens].flatMap(([name, token]) => {
    const base = tree.tokens.get(name);
    if (!base) return [at(name, `${owner} redefines no token of tokens.json`, "remove it, or add the token to tokens.json")];
    const type = typeOf(tree, base);
    if (token.node.$type !== undefined && type === undefined) return [at(name, `$type "${token.node.$type}" has nothing to match, tokens.json's token has no $type`, "give tokens.json's token a $type, or drop this one")];
    if (token.node.$type !== undefined && token.node.$type !== type) return [at(name, `$type "${token.node.$type}" differs from tokens.json's "${type}"`, `set $type to "${type}", or drop it`)];
    if (isRaw(token)) return rawValueProblems(token, names).map((found) => at(name, found.message, found.fix));
    const found = shapeProblem(type, token.node.$value) ?? aliasProblem(tree, token.node.$value, type);
    return found ? [at(name, `${owner}: ${found.message}`, found.fix)] : [];
  });
}

/** A token several modifiers redefine takes the value of the one later in `resolutionOrder`. */
function resolverProblems(tree, project) {
  const file = resolverFileOf(project);
  const resolver = readJson(project, file);
  if (resolver.problem === MISSING) return resolverOfProject(project) === null ? [] : [{ file, message: `${MISSING}, generate it ${REGENERATE}`, fix: RUN_TOKENS }];
  if (!resolver.value) return resolver.problem ? [{ file, message: resolver.problem, fix: RUN_TOKENS }] : [];
  const kinds = [themeKind(project), platformKind(project)].map((kind) => ({ ...kind, ...namedContexts(resolver.value, kind, file) }));
  const breakpoints = breakpointContexts(resolver.value, breakpointsOf(systemOf(project)), file);
  const found = [...resolverBaseProblems(resolver.value, project, file), ...kinds.flatMap((kind) => kind.problems), ...breakpoints.problems];
  if (tree.unusable) return found; // a context file is read against tokens.json, which T1 names
  return [
    ...found,
    ...kinds.flatMap(({ modifier, contexts }) => Object.entries(contexts).flatMap(([name, files]) => files.flatMap((each) => redefinitionProblems(tree, project, `${modifier} "${name}"`, each)))),
    ...breakpoints.contexts.flatMap(({ breakpoint, files }) => files.flatMap((context) => redefinitionProblems(tree, project, `breakpoint "${breakpoint}"`, context))),
    ...contextLoopProblems(tree, project),
  ];
}

/** A raw CSS value's `var()`s name tokens and never lead back; a cycle of aliases alone is T5's. */
function rawCssProblems(tree, project) {
  const at = tokenProblem(project);
  const names = propertiesOf(tree);
  const base = baseEntries(tree, project);
  return [...tree.tokens].filter(([, token]) => typeof rawCssOf(token) === "string" && rawCssOf(token).trim()).flatMap(([name, token]) => [...rawValueProblems(token, names), loopProblem(base, entryOf(name, token))].filter(Boolean).map((found) => at(name, found.message, found.fix)));
}

/** Components and screens, which cite tokens. */
const tokened = (project) => placed(project).filter((record) => TOKENED_KINDS.includes(record.frontMatter.kind));

function citedTokenProblems(tree, project) {
  if (tree.unusable) return [];
  return tokened(project).flatMap((record) =>
    list(record.frontMatter.tokens)
      .filter((name) => !tree.tokens.has(name))
      .map((name) => ({ file: record.file, message: `token "${name}" is not in tokens.json`, fix: "remove it from tokens, or add it to tokens.json", excerpt: name }))
  );
}

/** Whether a token path sits under a group system.md declares primitive. */
const isPrimitive = (name, groups) => groups.some((group) => name === group || name.startsWith(`${group}${PATH_SEPARATOR}`));

function primitiveProblems(tree, project) {
  const groups = list(systemOf(project)?.frontMatter.primitives);
  return tokened(project).flatMap((record) =>
    list(record.frontMatter.tokens)
      .filter((name) => isPrimitive(name, groups))
      .map((name) => ({ file: record.file, message: `token "${name}" is a primitive, use a semantic token`, fix: "cite a semantic token, in a group primitives does not list", excerpt: name }))
  );
}

/** A token as the stylesheet sees it: its raw CSS, else its alias's token, else its value. */
function entryOf(name, token, type, file) {
  const alias = aliasOf(token.node.$value);
  if (isRaw(token)) return { name, type, file, raw: rawCssOf(token) };
  return alias === undefined ? { name, type, file, value: token.node.$value } : { name, type, file, alias };
}

function regionTrees(project, kind) {
  const resolver = readJson(project, resolverFileOf(project));
  const { contexts } = resolver.value ? namedContexts(resolver.value, kind, resolverFileOf(project)) : { contexts: {} };
  return kind.names.slice(1).map((name) => ({ owner: `${kind.modifier} "${name}"`, region: kind.region, name, files: (contexts[name] ?? []).map((file) => ({ file, tree: readTree(project, file) })) }));
}
const themeTrees = (project) => regionTrees(project, themeKind(project));
const platformTrees = (project) => regionTrees(project, platformKind(project));

/** What each breakpoint context redefines, in Resolver order, with its media and files. */
function breakpointTrees(project) {
  const resolver = readJson(project, resolverFileOf(project));
  const { contexts } = resolver.value ? breakpointContexts(resolver.value, breakpointsOf(systemOf(project)), resolverFileOf(project)) : { contexts: [] };
  return contexts.map(({ files, ...context }) => ({ ...context, files: files.map((file) => ({ file, tree: readTree(project, file) })) }));
}

/** The tokens of context files as the stylesheet sees them, `typeFor` giving each its type. */
const contextEntries = (files, typeFor = () => undefined) => files.flatMap(({ file, tree: own }) => [...own.tokens].map(([name, token]) => entryOf(name, token, typeFor(name), file)));

/** The tokens of tokens.json as the stylesheet sees them. */
const baseEntries = (tree, project) => contextEntries([{ file: project.tokensFile, tree }]);

/** A declaration depending on itself: the browser computes it as if the property were never set. */
function loopProblem(declarations, entry) {
  const cited = loopOf(declarations, entry);
  if (cited === undefined) return null;
  return cited === customProperty(entry.name)
    ? bad("cites itself, so the browser computes nothing: write a primitive value", "write a primitive value that does not cite itself")
    : bad(`cites ${cited}, which leads back to it`, "break the loop: cite a token that does not lead back");
}

/** Which neither file shows alone. */
function contextLoopProblems(tree, project) {
  const base = baseEntries(tree, project);
  const contexts = [...themeTrees(project), ...platformTrees(project), ...breakpointTrees(project).map(({ breakpoint, files }) => ({ owner: `breakpoint "${breakpoint}"`, files }))];
  return contexts.flatMap(({ owner, files }) => {
    const own = contextEntries(files);
    const layered = [...base.filter((entry) => !own.some((each) => each.name === entry.name)), ...own];
    return own.flatMap((entry) => {
      const found = loopProblem(layered, entry);
      return found ? [{ file: entry.file, message: `${entry.name}: ${owner}: ${found.message}`, fix: found.fix, excerpt: entry.name }] : [];
    });
  });
}

/** The modifiers of the Resolver in its `resolutionOrder`, the one that wins last. */
function modifierOrder(project) {
  const resolver = readJson(project, resolverFileOf(project)).value ?? {};
  const steps = (resolver.resolutionOrder ?? []).map((step) => step?.$ref);
  return MODIFIERS.filter((modifier) => steps.includes(orderRef(modifier))).sort((a, b) => steps.indexOf(orderRef(a)) - steps.indexOf(orderRef(b)));
}

/** `css` is null when a composite token has no raw CSS, which `problems` names. */
function generate(project) {
  const tree = read(project);
  const base = [...tree.tokens].map(([name, token]) => entryOf(name, token, typeOf(tree, token), project.tokensFile));
  const typeFor = (name) => typeOf(tree, tree.tokens.get(name));
  return render({
    base,
    themes: themeTrees(project).map(({ name, files }) => ({ theme: name, tokens: contextEntries(files, typeFor) })),
    // A platform that changes no value needs no block.
    platforms: platformTrees(project).map(({ name, files }) => ({ platform: name, tokens: contextEntries(files, typeFor) })).filter(({ tokens }) => tokens.length),
    breakpoints: breakpointTrees(project).map(({ media, files }) => ({ media, tokens: contextEntries(files, typeFor) })),
    order: modifierOrder(project),
  });
}

const BASE_RULES = {
  T1: jsonProblems,
  T2: nameProblems,
  T3: typeProblems,
  T4: shapeProblems,
  T5: aliasProblems,
  T6: resolverProblems,
  T7: citedTokenProblems,
  T8: primitiveProblems,
  T9: rawCssProblems,
};

const run = (find, project) => find(read(project), project);

/** The problems that keep tokens.css from being generated: every token rule but T10. */
const blockers = checkOf(BASE_RULES, run);

const REGENERATE = "with the engine's tokens command";

/** tokens.css is judged only while tokens have no error; a composite without raw CSS is named. */
function stylesheetProblems(tree, project) {
  if (blockers(project).length || awaitsElements(tree, project)) return [];
  const { css, problems } = generate(project);
  if (css === null) return problems;
  const file = cssFileOf(project);
  if (!fs.existsSync(nodePath.join(project.root, file))) return [{ file, message: `missing, generate it ${REGENERATE}`, fix: RUN_TOKENS }];
  const current = text(project, file);
  return current === null || current === css ? [] : [{ file, message: `out of date with the tokens, regenerate it ${REGENERATE}`, fix: RUN_TOKENS }];
}

/** A primitive group whose token type no semantic token cites: no record may cite a primitive. */
function coverageProblems(tree, project) {
  const system = systemOf(project);
  const groups = list(system?.frontMatter.primitives);
  if (!groups.length || blockers(project).length) return [];
  const cited = new Set([...citations(project)].filter(([name]) => !isPrimitive(name, groups)).flatMap(([, names]) => names));
  return groups.flatMap((group) => {
    const members = [...tree.tokens].filter(([name]) => isPrimitive(name, [group]));
    const types = [...new Set(members.map(([, token]) => typeOf(tree, token)))].filter((type) => type !== undefined);
    return types
      .filter((type) => !members.some(([name, token]) => typeOf(tree, token) === type && cited.has(name)))
      .map((type) => ({ file: system.file, message: `primitives "${group}": no semantic token cites its ${type} tokens, so no record can use them`, fix: "add a semantic token citing one, in a group primitives does not list", excerpt: group }));
  });
}

/** A border may be decoration, so the focus colour alone must show on the grounds. */
function focusProblems(tree, project) {
  if (blockers(project).length) return [];
  const { themes, primitives } = systemOf(project)?.frontMatter ?? {};
  const roles = catalog(project).filter(({ name, type }) => type === "color" && !isPrimitive(name, list(primitives)));
  const valuesIn = resolvedValues(project);
  return (list(themes).length ? list(themes) : [BASE_THEME]).flatMap((theme) =>
    weakFocusOf(roles, valuesIn.get(`:root[data-theme="${theme}"]`) ?? valuesIn.get(BASE_CONTEXT) ?? new Map()).map(({ fg, bg, ratio }) => ({
      file: project.tokensFile,
      message: `${theme}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, below ${NON_TEXT_RATIO}`,
      fix: `use a focus colour whose contrast reaches ${NON_TEXT_RATIO}:1, the WCAG 2.2 AA minimum for what is not text (1.4.11)`,
      excerpt: fg,
    }))
  );
}

const RULES = { ...BASE_RULES, T10: stylesheetProblems, T11: coverageProblems, T12: focusProblems };

/** Every broken token rule, in rule order. */
const check = checkOf(RULES, run);

/** Every token's CSS property; null when tokens.json is unreadable, so renders do not repeat T1. */
function cssNames(project) {
  const tree = read(project);
  return tree.unusable ? null : propertiesOf(tree);
}

/** `type` is absent for a raw CSS token without `$type`. */
function catalog(project) {
  const tree = read(project);
  return [...tree.tokens].map(([name, token]) => ({ name, type: typeOf(tree, token), property: customProperty(name) }));
}

/** Every token's name by its CSS custom property. */
const namesByProperty = (tree) => new Map([...tree.tokens.keys()].map((name) => [customProperty(name), name]));

function citations(project) {
  const tree = read(project);
  const byProperty = namesByProperty(tree);
  const found = new Map(baseEntries(tree, project).map((entry) => [entry.name, citedBy(entry)]));
  for (const { files } of [...themeTrees(project), ...platformTrees(project), ...breakpointTrees(project)]) {
    for (const entry of contextEntries(files)) found.get(entry.name)?.push(...citedBy(entry));
  }
  return new Map([...found].map(([name, cited]) => [name, [...new Set(cited.map((property) => byProperty.get(property)).filter(Boolean))]]));
}

/** Empty when no stylesheet can be generated. */
function resolvedValues(project) {
  const { css } = generate(project);
  if (css === null) return new Map();
  const sheet = declarationsOf(css);
  const names = namesByProperty(read(project));
  return new Map(
    contextsOf([sheet]).map((key) => {
      const values = layered(sheet, key);
      return [key, new Map([...values.keys()].filter((property) => names.has(property)).map((property) => [names.get(property), resolved(values, property)]))];
    })
  );
}

const tokenNameOf = (project, ref) => namesByProperty(read(project)).get(ref) ?? ref;

module.exports = { check, blockers, generate, catalog, citations, resolvedValues, TYPES, tokenNameOf, cssNames, cssFileOf };
