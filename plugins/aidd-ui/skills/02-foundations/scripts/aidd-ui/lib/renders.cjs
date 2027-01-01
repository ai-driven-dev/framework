// A wireframe render shows every state and zone, no style; a screen's adds V11 and V12, V14 reads a component's too.
const path = require("node:path");
const { list, blank, lineOf, escapeRegex, LINE_BREAK } = require("./markdown.cjs");
const { placed, byId, tokensUsedBy, variantOf, systemOf, fm, TOKENED_KINDS } = require("./model.cjs");
const { PATTERNS, findLiterals, styled, painted, declaresRightToLeft } = require("./literals.cjs");
const { VAR_REFERENCE, customProperty, rulesOf } = require("./css.cjs");
const { cssNames, resolvedValues, blockers } = require("./tokens.cjs");
const { parse, over, contrast } = require("./colour.cjs");
const { platformsOf, platformEntries } = require("./code.cjs");
const { text, checkOf, RENDER_EXTENSION, CSS_FILE, SYSTEM_FILE, WARNING } = require("./project.cjs");

const STYLESHEET_HREF = `../${CSS_FILE}`; // renders sit one folder below the generated stylesheet
const STYLESHEET_LINK = `<link rel="stylesheet" href="${STYLESHEET_HREF}">`;
const LINK_TAG = /<link\b[^>]*>/g;
const STYLE_BLOCK = /<style\b[^>]*>[\s\S]*?<\/style>/gi;

// Copy and code, not tags.
const NOT_MARKUP = /<!--[\s\S]*?-->|<(style|script)\b[\s\S]*?<\/\1\s*>/gi;
const TAG = /<([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
const TAG_OR_END = /<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
const VOID_TAGS = ["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]; // they close nothing
const PSEUDO_ELEMENT = "::";
const STATE = /[[:]/; // a selector that holds only in a state
const QUOTED_VALUE = /"[^"]*"|'[^']*'/g;
// What shows another theme or platform.
const SWITCH_ATTRIBUTE = /\sdata-(theme|platform)(?![\w-])/gi;
const SWITCHED_ELEMENT = "html";

const DECLARED_PROPERTY = /(--[\w-]+)\s*:/g; // a property the render sets itself, not a token
const WIREFRAME = "wireframe";
// What dresses a render, each with the excerpt it names: a wireframe is structure only.
const STYLES = [
  [/<style\b/i, "<style"],
  [/<link\b[^>]*\brel\s*=\s*["']?stylesheet\b/i, "<link"],
  [/\sstyle\s*=/i, "style="],
];
const COMMENT = /<!--[\s\S]*?-->/g;

const CONTRAST_MINIMUM = 4.5;
const TOUCH_FLOOR = 24; // px
const TOUCH_KEY = "touch-target";
const REM = 16; // px, the browser's default
const DEFAULT_PLATFORM = "default";
const BASE_CONTEXT = ""; // the key of `resolvedValues` for the base
const HEIGHTS = ["height", "min-height", "block-size", "min-block-size"];
const WIDTHS = ["width", "inline-size"];
const MIN_WIDTHS = ["min-width", "min-inline-size"]; // widens a small width; alone it narrows nothing, as the content decides
// A button or a link with what it holds: neither nests in itself.
const CONTROL = /<(button|a)\b((?:"[^"]*"|'[^']*'|[^>"'])*)>([\s\S]*?)<\/\1\s*>/gi;
const HIDDEN_ATTRIBUTE = /\saria-hidden\s*=\s*["']?true\b/i;
const HIDDEN_ELEMENT = /<([a-z][\w:-]*)\b(?=[^>]*\saria-hidden\s*=\s*["']?true\b)[^>]*>[\s\S]*?<\/\1\s*>/gi;
const LINK_TARGET = /\shref\s*=/i;
const NAMING_ATTRIBUTE = /\s(?:aria-label|aria-labelledby|title|alt)\s*=\s*(?:"\s*[^"\s]|'\s*[^'\s]|[^"'\s>])/i;
const INTERACTIVE = ["button", "a", "input", "select", "textarea"];
const STYLE_TAGS = /^<style\b[^>]*>|<\/style>$/gi;
const DECLARATION = /([\w-]+)\s*:\s*([^;]+)/g;
const VAR_CALL = /var\(\s*(--[\w-]+)\s*(?:,[^)]*)?\)/g;
const LENGTH = /^(-?\d*\.?\d+)(px|rem)?$/;
const CLASS_ATTRIBUTE = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const ROLE_ATTRIBUTE = /\srole\s*=\s*["']?([a-z]+)/i;
const CONTROL_ROLES = ["link", "radio", "switch", "tab"];

const renderOf = (record) => `${path.dirname(record.file)}/${record.frontMatter.id}${RENDER_EXTENSION}`;
const shownBy = (kinds) => (project) => placed(project).filter((record) => kinds.includes(record.frontMatter.kind) && record.frontMatter.id === record.name);
const rendered = shownBy(TOKENED_KINDS);
const shown = shownBy([...TOKENED_KINDS, WIREFRAME]); // every record with a render
const wireframeRenders = (project) => shownBy([WIREFRAME])(project).map(renderOf).filter((file) => project.renders.includes(file));
/** A render's text; empty when unreadable, which the loader reports once. */
const readRender = (project, file) => text(project, file) ?? "";

function presenceProblems(project) {
  return shown(project)
    .filter((record) => !project.renders.includes(renderOf(record)))
    .map((record) => ({ file: record.file, message: `no render beside it, expected ${path.basename(renderOf(record))}`, fix: "write the render beside it", excerpt: path.basename(renderOf(record)) }));
}

/** The attribute that shows a `variants` item on an element. */
function variantAttribute(item) {
  const { axis, value } = variantOf(item);
  return `data-${axis}="${value}"`;
}

function coverageProblems(project) {
  return shown(project)
    .filter((record) => project.renders.includes(renderOf(record)))
    .flatMap((record) => {
      // A selector in a style block shows nothing.
      const html = text(project, renderOf(record))?.split(STYLE_BLOCK).join("");
      if (html === undefined) return [];
      const wanted = [...list(record.frontMatter.variants).map(variantAttribute), ...list(record.frontMatter.states).map((value) => `data-state="${value}"`), ...list(record.frontMatter.zones).map((value) => `data-zone="${value}"`)];
      return wanted.filter((attribute) => !html.includes(attribute)).map((attribute) => ({ file: renderOf(record), message: `no ${attribute}`, fix: "add an element carrying it to the render", excerpt: attribute }));
    });
}

function referenceProblems(project) {
  const tokens = cssNames(project);
  if (tokens === null) return [];
  return project.renders.flatMap((file) => {
    const html = readRender(project, file);
    const names = new Set([...tokens, ...[...html.matchAll(DECLARED_PROPERTY)].map((match) => match[1])]);
    return html
      .split(LINE_BREAK)
      .flatMap((line, index) =>
        [...line.matchAll(VAR_REFERENCE)]
          .filter((match) => !names.has(match[1]))
          .map((match) => ({ file, message: `line ${index + 1}: var(${match[1]}) names no token`, fix: "cite a token that exists, or add the token", excerpt: `var(${match[1]})` }))
      );
  });
}

/** A render uses only tokens its record or its elements declare, so impact misses none. */
function declaredProblems(project) {
  const tokens = cssNames(project);
  if (tokens === null) return [];
  const index = byId(project);
  return rendered(project)
    .filter((record) => project.renders.includes(renderOf(record)))
    .flatMap((record) => {
      const declared = new Set(tokensUsedBy(index, record).map(customProperty));
      return readRender(project, renderOf(record))
        .split(LINE_BREAK)
        .flatMap((line, index) =>
          [...line.matchAll(VAR_REFERENCE)]
            .filter((match) => tokens.has(match[1]) && !declared.has(match[1]))
            .map((match) => ({ file: renderOf(record), message: `line ${index + 1}: var(${match[1]}) is a token ${record.frontMatter.id} does not declare`, fix: "add the token to the record's tokens", excerpt: `var(${match[1]})` }))
        );
    });
}

/** A theme or platform is shown by the document's own attribute, so it is set on `<html>` alone. */
function switchProblems(project) {
  return project.renders.flatMap((file) => {
    const markup = readRender(project, file).replace(NOT_MARKUP, blank);
    return [...markup.matchAll(TAG)]
      .filter(([, tag]) => tag.toLowerCase() !== SWITCHED_ELEMENT)
      .flatMap(({ 1: tag, 2: attributes, index }) =>
        [...attributes.replace(QUOTED_VALUE, "").matchAll(SWITCH_ATTRIBUTE)].map(([, kind]) => ({
          file,
          message: `line ${lineOf(markup, index)}: data-${kind.toLowerCase()} on <${tag.toLowerCase()}>, set it on <html> alone`,
          fix: "set it on <html> alone",
          excerpt: `data-${kind.toLowerCase()}`,
        }))
      );
  });
}

/** Whether a render has a `<link>` that loads the generated stylesheet. */
const loadsStylesheet = (html) => (html.match(LINK_TAG) ?? []).some((tag) => tag.includes(`href="${STYLESHEET_HREF}"`));

/** A render takes its token values from the generated stylesheet, so a token change reaches it. */
function stylesheetProblems(project) {
  return rendered(project)
    .map(renderOf)
    .filter((file) => project.renders.includes(file) && text(project, file) !== null && !loadsStylesheet(text(project, file)))
    .map((file) => ({ file, message: `does not load ${STYLESHEET_HREF}, add ${STYLESHEET_LINK}`, fix: `add ${STYLESHEET_LINK}`, excerpt: STYLESHEET_HREF }));
}

function styleProblems(project) {
  return wireframeRenders(project).flatMap((file) =>
    readRender(project, file)
      .replace(COMMENT, blank)
      .split(LINE_BREAK)
      .flatMap((line, index) => STYLES.filter(([pattern]) => pattern.test(line)).map(([, excerpt]) => ({ file, message: `line ${index + 1}: a wireframe holds no style, remove it`, fix: "remove the style: the screen dressing the wireframe carries it", excerpt })))
  );
}

const literalProblems = (pattern, { applies = () => true, scanned = styled } = {}) => (project) =>
  applies(project) ? project.renders.flatMap((file) => findLiterals(scanned(readRender(project, file)), pattern).map(({ literal, ...found }) => ({ file, ...found }))) : [];

/** The screens whose render exists, with its text. */
const screenRenders = (project) =>
  shownBy(["screen"])(project)
    .filter((record) => project.renders.includes(renderOf(record)))
    .map((record) => ({ record, file: renderOf(record), html: readRender(project, renderOf(record)) }));

/** The rules of a render's style blocks outside any query, as `{selector, declarations}`. */
function rulesIn(html) {
  const css = [...html.matchAll(STYLE_BLOCK)].map(([block]) => block.replace(STYLE_TAGS, "")).join("\n");
  return rulesOf(css)
    .rules.filter(({ media }) => media === null)
    .map(({ selector, body }) => ({ selector, declarations: new Map([...body.matchAll(DECLARATION)].map(([, name, value]) => [name.toLowerCase(), value.trim()])) }));
}

/** Every token's resolved values; none while tokens cannot generate a stylesheet (T1 to T10). */
const resolvedOf = (project) => (blockers(project).length ? new Map() : resolvedValues(project));

/** The values of the tokens in force in `context`, by custom property. */
const propertiesIn = (resolved, context) => new Map([...(resolved.get(context) ?? resolved.get(BASE_CONTEXT) ?? [])].map(([name, value]) => [customProperty(name), value]));
const withValues = (value, properties) => value.replace(VAR_CALL, (call, name) => properties.get(name) ?? call);
const backgroundOf = (declarations) => declarations.get("background-color") ?? declarations.get("background");
const selectorsOf = (selector) => selector.split(",").map((each) => each.trim());
const classesOf = (attributes) => (CLASS_ATTRIBUTE.exec(attributes)?.slice(1).find(Boolean) ?? "").split(/\s+/).filter(Boolean);

const attributeNames = (attributes) => [...attributes.replace(QUOTED_VALUE, "").matchAll(/\s([^\s=/>]+)/g)].map(([, name]) => name.toLowerCase());

/** A closing tag closes the last one open. */
function elementsIn(html) {
  const open = [];
  const elements = [];
  for (const [, closing, tag, attributes] of html.replace(NOT_MARKUP, blank).matchAll(TAG_OR_END)) {
    if (closing) open.pop();
    else {
      const element = { tag: tag.toLowerCase(), classes: classesOf(attributes), attributes: attributeNames(attributes), role: ROLE_ATTRIBUTE.exec(attributes)?.[1].toLowerCase(), parent: open.at(-1) };
      elements.push(element);
      if (!VOID_TAGS.includes(element.tag) && !attributes.endsWith("/")) open.push(element);
    }
  }
  return elements;
}

/** `>` reads as a descendant; an attribute filter asks for the attribute, whatever its value. */
const chainsOf = (selector) =>
  selectorsOf(selector).map((each) =>
    each.split(/\s*>\s*|\s+/).map((compound) => ({ tag: /^[a-z][\w-]*/i.exec(compound)?.[0].toLowerCase(), classes: [...compound.matchAll(/\.([\w-]+)/g)].map(([, name]) => name), attributes: [...compound.matchAll(/\[\s*([\w:-]+)/g)].map(([, name]) => name.toLowerCase()) }))
  );

const fits = ({ tag, classes, attributes }, element) => (tag === undefined || tag === element.tag) && classes.every((name) => element.classes.includes(name)) && attributes.every((name) => element.attributes.includes(name));

/** Whether an element is the target of a chain: each compound before the last fits an ancestor. */
function reaches(chain, element) {
  if (!fits(chain.at(-1), element)) return false;
  let above = element.parent;
  for (const compound of chain.slice(0, -1).reverse()) {
    while (above && !fits(compound, above)) above = above.parent;
    if (!above) return false;
    above = above.parent;
  }
  return true;
}

/** What a value reads as once its tokens are resolved, beside what the render wrote. */
const shownAs = (written, value) => (written === value ? written : `${written} (${value})`);

/** The colour behind a render: its `body` background, when opaque. */
function backdropOf(rules, properties) {
  const written = rules.filter(({ selector }) => selectorsOf(selector).includes("body")).map(({ declarations }) => backgroundOf(declarations)).filter(Boolean).at(-1);
  const colour = written === undefined ? null : parse(withValues(written, properties));
  return colour?.a === 1 ? colour : null;
}

/** The background composed over the body's when translucent; null when nothing lies beneath. */
function ratioOf(top, below, backdrop) {
  const back = below.a === 1 ? below : backdrop && over(below, backdrop);
  return back ? contrast(over(top, back), back) : null;
}

/** A state's background is read, a transparent one passed over, another notation ends the walk. */
function backgroundsBehind(element, rules, properties) {
  const found = [];
  for (let each = element; each; each = each.parent) {
    let stop = false;
    for (const rule of rules.filter(({ chains }) => chains.some((chain) => reaches(chain, each)))) {
      const written = backgroundOf(rule.declarations);
      const value = withValues(written, properties);
      const colour = parse(value);
      if (colour === null) stop = true;
      else if (colour.a > 0) {
        found.push({ rule, written, value, colour });
        if (!STATE.test(rule.selector)) stop = true;
      }
    }
    if (stop) break;
  }
  return found;
}

/** A text with a colour alone is read on each background its rule's targets sit on. */
function contrastProblems(project) {
  const resolved = resolvedOf(project);
  const themes = list(systemOf(project)?.frontMatter.themes);
  return screenRenders(project).flatMap(({ file, html }) => {
    const rules = rulesIn(html);
    const elements = elementsIn(html);
    const grounded = rules.filter(({ selector, declarations }) => !selector.includes(PSEUDO_ELEMENT) && backgroundOf(declarations) !== undefined).map((rule) => ({ ...rule, chains: chainsOf(rule.selector) }));
    const pairs = grounded.filter(({ selector, declarations }) => declarations.has("color"));
    return (themes.length ? themes : [null]).flatMap((theme) => {
      const properties = propertiesIn(resolved, `:root[data-theme="${theme}"]`);
      const backdrop = backdropOf(rules, properties);
      const found = (selector, said, ratio) => [{ file, message: `${theme ?? "base"}: ${selector}: ${said} is ${ratio.toFixed(2)}:1, below ${CONTRAST_MINIMUM}`, fix: `use tokens whose contrast reaches ${CONTRAST_MINIMUM}:1, the WCAG 2.2 AA minimum for normal text (1.4.3)`, excerpt: selector }];
      return rules.flatMap(({ selector, declarations }) => {
        const [written, behind] = [declarations.get("color"), backgroundOf(declarations)];
        if (written === undefined) return [];
        const text = withValues(written, properties);
        const top = parse(text);
        if (top === null) return [];
        if (behind === undefined) {
          if (selector.includes(PSEUDO_ELEMENT)) return [];
          const chains = chainsOf(selector);
          const backgrounds = new Map(elements.filter((element) => chains.some((chain) => reaches(chain, element)) && (STATE.test(selector) || !pairs.some((pair) => pair.chains.some((chain) => reaches(chain, element))))).flatMap((element) => backgroundsBehind(element, grounded, properties)).map((each) => [each.rule, each]));
          return [...backgrounds.values()].flatMap(({ rule, written: shown, value, colour }) => {
            const ratio = ratioOf(top, colour, backdrop);
            return ratio === null || ratio >= CONTRAST_MINIMUM ? [] : found(selector, `${shownAs(written, text)} on ${shownAs(shown, value)} behind ${rule.selector}`, ratio);
          });
        }
        const background = withValues(behind, properties);
        const below = parse(background);
        const ratio = below === null ? null : ratioOf(top, below, backdrop);
        return ratio === null || ratio >= CONTRAST_MINIMUM ? [] : found(selector, `${shownAs(written, text)} on ${shownAs(behind, background)}`, ratio);
      });
    });
  });
}

const isControl = ({ tag, role }) => CONTROL_ROLES.includes(role) || INTERACTIVE.includes(tag);

/** Whether a compound names an element: `*` or a lone pseudo-class names none. */
const names = ({ tag, classes, attributes }) => tag !== undefined || classes.length > 0 || attributes.length > 0;

/** A length in px; null for a unit or a notation it does not read. A bare number is px. */
function pixels(value) {
  const found = LENGTH.exec(value);
  return found === null ? null : Number(found[1]) * (found[2] === "rem" ? REM : 1);
}

/** The floor of a screen: the highest of its platforms' as a pair `[platform, px]`. */
function floorOf(project, record) {
  const raised = new Map(platformEntries(project, TOUCH_KEY).map(({ platform, path: floor }) => [platform, Number(floor)]));
  const own = list(fm(record).platforms);
  const floors = (own.length ? own : platformsOf(project)).map((platform) => [platform, Math.max(TOUCH_FLOOR, raised.get(platform) ?? 0)]);
  return floors.reduce((best, each) => (each[1] > best[1] ? each : best), floors[0] ?? [DEFAULT_PLATFORM, TOUCH_FLOOR]);
}

/** The sides a rule declares, as pairs `[property, px]`: its largest height, and its width unless a minimum widens it. */
function sidesOf(declarations, properties) {
  const largest = (sizes) => sizes.filter((name) => declarations.has(name)).map((name) => [name, pixels(withValues(declarations.get(name), properties))]).filter(([, size]) => size !== null).sort(([, a], [, b]) => b - a)[0];
  const [height, width, widest] = [largest(HEIGHTS), largest(WIDTHS), largest([...WIDTHS, ...MIN_WIDTHS])];
  return [...(height ? [height] : []), ...(width ? [widest] : [])];
}

/** A target is read from its rule's declared sides alone: an undeclared one is not checked. */
function targetProblems(project) {
  const properties = propertiesIn(resolvedOf(project), BASE_CONTEXT);
  return screenRenders(project).flatMap(({ record, file, html }) => {
    const [platform, floor] = floorOf(project, record);
    const source = floor === TOUCH_FLOOR ? "the WCAG 2.2 AA minimum for a target (2.5.8)" : `the floor ${SYSTEM_FILE} sets`;
    const controls = elementsIn(html).filter(isControl);
    return rulesIn(html).flatMap(({ selector, declarations }) => {
      if (selector.includes(PSEUDO_ELEMENT)) return [];
      const chains = chainsOf(selector).filter((chain) => names(chain.at(-1)));
      const element = controls.find((each) => chains.some((chain) => reaches(chain, each)));
      if (element === undefined) return [];
      return sidesOf(declarations, properties)
        .filter(([, size]) => size < floor)
        .map(([name, size]) => ({ file, message: `${element.tag} (${selector}): ${name} ${size}px is below the ${floor}px floor of ${platform}`, fix: `give it at least ${floor}px, ${source}`, excerpt: selector }));
    });
  });
}

/** Whether a control's own attributes, or what it holds, give it a name a person can hear. */
function isNamed(attributes, content) {
  const heard = content.replace(HIDDEN_ELEMENT, "");
  return NAMING_ATTRIBUTE.test(attributes) || NAMING_ATTRIBUTE.test(heard) || heard.replace(TAG_OR_END, "").trim() !== "";
}

/** A control holding an icon alone says nothing to a person who cannot see it. */
function namelessProblems(project) {
  return rendered(project).map(renderOf).filter((file) => project.renders.includes(file)).flatMap((file) => {
    const markup = readRender(project, file).replace(NOT_MARKUP, blank);
    return [...markup.matchAll(CONTROL)]
      .filter(([, tag, attributes, content]) => !HIDDEN_ATTRIBUTE.test(attributes) && (tag.toLowerCase() !== "a" || LINK_TARGET.test(attributes)) && !isNamed(attributes, content))
      .map(({ 1: tag, 2: attributes, index }) => ({ file, message: `line ${lineOf(markup, index)}: <${tag.toLowerCase()}> has no name a person can hear`, fix: "give it a text or an aria-label, as WCAG 2.2 asks (4.1.2)", excerpt: `<${tag}${attributes}>` }));
  });
}

// A state's markup; sections do not nest in a wireframe, a stated limit.
const STATE_SECTION = /<section\b[^>]*\bdata-state="([^"]*)"[^>]*>([\s\S]*?)<\/section>/gi;

/** A wireframe state with the markup of an earlier one shows nothing different: a warning. */
function sameStateProblems(project) {
  return wireframeRenders(project).flatMap((file) => {
    const first = new Map();
    return [...readRender(project, file).matchAll(STATE_SECTION)].flatMap(([, state, markup]) => {
      const shape = markup.replace(/\s+/g, " ").trim();
      const earlier = first.get(shape);
      if (earlier === undefined) return first.set(shape, state) && [];
      return [{ severity: WARNING, file, message: `state "${state}" holds the same markup as state "${earlier}"`, fix: "show in it what changes, or remove the state", excerpt: `data-state="${state}"` }];
    });
  });
}

const RULES = {
  V1: presenceProblems,
  V2: coverageProblems,
  V3: referenceProblems,
  V4: literalProblems(PATTERNS.colour, { scanned: painted }),
  V5: literalProblems(PATTERNS.physical, { applies: declaresRightToLeft }),
  V6: literalProblems(PATTERNS.unit),
  V7: declaredProblems,
  V8: stylesheetProblems,
  V9: switchProblems,
  V10: styleProblems,
  V11: contrastProblems,
  V12: targetProblems,
  V13: sameStateProblems,
  V14: namelessProblems,
};

/** Every broken render rule, in rule order. */
const check = checkOf(RULES);

module.exports = { check, renderOf, loadsStylesheet, STYLESHEET_HREF };
