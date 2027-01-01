const assert = require("node:assert/strict");
const path = require("node:path");
const { describe, it, beforeEach, afterEach } = require("node:test");
const { fixLedger, PATHS, LIB, makeTmp, removeTmp, writeProject, generateStylesheet, edit, editTokens, put } = require("../fixtures/aidd-ui/project.js");

// The colours are synthetic, chosen for the contrast each case needs.
const { load } = require(path.join(LIB, "project.cjs"));
const tokens = require(path.join(LIB, "tokens.cjs"));
const renders = require(path.join(LIB, "renders.cjs"));

const { SYSTEM, TOKENS, DARK, BUTTON_RENDER, HOME_RENDER, WIREFRAME_RENDER } = PATHS;
const WHITE = "#ffffff";
const BLACK = "#000000";
const PALE = "#cccccc"; // 1.61:1 on white
const MIDDLE = "#949494"; // 3.03:1 on white
const SHORT = "#969696"; // 2.96:1 on white

let tmp;
const ledger = fixLedger();

beforeEach(() => {
  tmp = makeTmp("aidd-ui-accessibility-");
  writeProject(tmp);
});

afterEach(() => removeTmp(tmp));

/** What one rule finds, as `file: message`. */
const found = (check, rule) => ledger.note(check(load(tmp)).filter((problem) => problem.rule === rule)).map((problem) => `${problem.file}: ${problem.message}`);

const srgb = (hex) => ({ $value: { colorSpace: "srgb", components: [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255), hex } });

describe("aidd-ui T12 focus contrast", () => {
  const roles = (colours) => editTokens(tmp, (tree) => Object.assign(tree.color, Object.fromEntries(Object.entries(colours).map(([name, hex]) => [name, srgb(hex)]))));
  const weak = () => found(tokens.check, "T12");
  const everyTheme = (tail) => ["light", "dark"].map((theme) => `${TOKENS}: ${theme}: ${tail}`);

  it("names a focus colour below 3 to 1 on a ground, in every theme that shows it", () => {
    roles({ background: WHITE, focus: PALE });
    assert.deepEqual(weak(), everyTheme("color.focus on color.background is 1.61:1, below 3"));
  });

  it("names each ground it falls short on, and only those", () => {
    roles({ background: WHITE, surface: BLACK, focus: PALE });
    assert.deepEqual(weak(), everyTheme("color.focus on color.background is 1.61:1, below 3"));
  });

  it("fails 2.96 and passes 3.03", () => {
    roles({ background: WHITE, focus: SHORT });
    assert.deepEqual(weak(), everyTheme("color.focus on color.background is 2.96:1, below 3"));
    roles({ focus: MIDDLE });
    assert.deepEqual(weak(), []);
  });

  it("reads each theme with its own values", () => {
    roles({ background: WHITE, focus: BLACK });
    put(tmp, DARK, JSON.stringify({ color: { background: srgb(BLACK) } }));
    generateStylesheet(tmp);
    assert.deepEqual(weak(), [`${TOKENS}: dark: color.focus on color.background is 1.00:1, below 3`]);
  });

  it("passes a ring of two colours when one of them shows on the ground", () => {
    roles({ background: WHITE, "focus-inner": WHITE, "focus-outer": BLACK });
    assert.deepEqual(weak(), []);
  });

  it("leaves a pale border: it may be decoration", () => {
    roles({ background: WHITE, border: PALE });
    assert.deepEqual(weak(), []);
  });

  it("leaves a primitive named as a focus role", () => {
    roles({ background: WHITE, focus: PALE });
    edit(tmp, SYSTEM, "primitives: [color.brand]", "primitives: [color.brand, color.focus]");
    assert.deepEqual(weak(), []);
  });

  it("never keeps the stylesheet from being generated", () => {
    roles({ background: WHITE, focus: PALE });
    assert.deepEqual(tokens.blockers(load(tmp)), []);
  });
});

describe("aidd-ui V12 the width of a target", () => {
  const ICON = '<button class="go" aria-label="Close"><svg></svg></button>';
  const sized = (sizes) => editTokens(tmp, (tree) => (tree.size = Object.fromEntries(Object.entries(sizes).map(([name, value]) => [name, { $type: "dimension", $value: { value, unit: "px" } }]))));
  const addToHome = (css, markup = ICON) => edit(tmp, HOME_RENDER, "</body>", `<style>\n${css}\n</style>\n${markup}\n</body>`);
  const small = () => found(renders.check, "V12");

  beforeEach(() => sized({ tiny: 16, floor: 24 }));

  for (const property of ["width", "inline-size"]) it(`names a ${property} below the floor, however tall the target`, () => {
    addToHome(`.go { min-height: var(--size-floor); ${property}: var(--size-tiny); }`);
    assert.deepEqual(small(), [`${HOME_RENDER}: button (.go): ${property} 16px is below the 24px floor of web`]);
  });

  it("passes a width at the floor", () => {
    addToHome(".go { width: var(--size-floor); }");
    assert.deepEqual(small(), []);
  });

  for (const property of ["min-width", "min-inline-size"]) it(`leaves a small ${property} alone: the content may widen the target`, () => {
    addToHome(`.go { ${property}: 0; }`);
    assert.deepEqual(small(), []);
  });

  for (const property of ["min-width", "min-inline-size"]) it(`lets a ${property} at the floor widen a small width`, () => {
    addToHome(`.go { width: var(--size-tiny); ${property}: var(--size-floor); }`);
    assert.deepEqual(small(), []);
  });

  it("names both sides of a target too small on each", () => {
    addToHome(".go { height: var(--size-tiny); width: var(--size-tiny); }");
    assert.deepEqual(small(), ["height", "width"].map((property) => `${HOME_RENDER}: button (.go): ${property} 16px is below the 24px floor of web`));
  });

  it("never reads the size of what a target holds, or of its pseudo-element, as its own", () => {
    addToHome(".go svg { height: var(--size-tiny); width: var(--size-tiny); }\n.go::before { height: var(--size-tiny); width: var(--size-tiny); }");
    assert.deepEqual(small(), []);
  });

  for (const [title, before] of [["closes itself", '<svg class="box"><path d="M0 0"/></svg>'], ["holds nothing", '<p class="box">one<br>two</p>']]) it(`never takes a target for the child of what came before it, when an element there ${title}`, () => {
    addToHome(".box .go { width: var(--size-tiny); }", `${before}${ICON}`);
    assert.deepEqual(small(), []);
  });

  it("leaves a rule for every element", () => {
    addToHome("* { width: var(--size-tiny); }");
    assert.deepEqual(small(), []);
  });

  it("names the project's own floor, not the standard, once system.md raises it", () => {
    edit(tmp, SYSTEM, "platforms: [web]", "platforms: [mobile]\ntouch-target: [mobile=44]");
    addToHome(".go { width: var(--size-floor); }");
    assert.deepEqual(small(), [`${HOME_RENDER}: button (.go): width 24px is below the 44px floor of mobile`]);
  });
});

describe("aidd-ui V14 a control with no name", () => {
  const LINE = /line \d+/;
  const nameless = (file = BUTTON_RENDER) => found(renders.check, "V14").map((said) => said.replace(LINE, "line N")).map((said) => said.replace(`${file}: `, ""));
  const add = (html, file = BUTTON_RENDER) => edit(tmp, file, "</body>", `${html}\n</body>`);
  const said = (tag) => `line N: <${tag}> has no name a person can hear`;

  const NAMELESS = {
    "a button holding only an icon": ['<button class="x"><svg><path d="M0 0"/></svg></button>', "button"],
    "a link holding only an image with no alternative": ['<a href="/"><img src="logo.svg" alt=""></a>', "a"],
    "a button whose label is empty": ['<button aria-label=""></button>', "button"],
    "a button whose only text is hidden from a screen reader": ['<button><span aria-hidden="true">x</span></button>', "button"],
  };
  for (const [title, [html, tag]] of Object.entries(NAMELESS)) it(`names ${title}`, () => {
    add(html);
    assert.deepEqual(nameless(), [said(tag)]);
  });

  const NAMED = {
    "its text": '<button><svg></svg> <b>Save</b></button>',
    "an aria-label": '<button aria-label="Close"><svg></svg></button>',
    "an aria-labelledby": "<button aria-labelledby='title'><svg></svg></button>",
    "a title": '<a href="/" title="Home"><svg></svg></a>',
    "the alternative of its image": '<a href="/"><img src="logo.svg" alt="Home"></a>',
    "the label of its icon": '<button><svg role="img" aria-label="Close"></svg></button>',
    "the title of its icon": "<button><svg><title>Close</title></svg></button>",
  };
  for (const [title, html] of Object.entries(NAMED)) it(`takes a name from ${title}`, () => {
    add(html);
    assert.deepEqual(nameless(), []);
  });

  it("leaves a control hidden from a screen reader, and an anchor that leads nowhere", () => {
    add('<button aria-hidden="true"><svg></svg></button>\n<a id="top"></a>');
    assert.deepEqual(nameless(), []);
  });

  it("reads each control by itself, and screens too", () => {
    add('<button>Save</button><button></button><button>Close</button>', HOME_RENDER);
    assert.deepEqual(nameless(HOME_RENDER), [said("button")]);
  });

  it("leaves a wireframe and the code of a render", () => {
    add("<button></button>", WIREFRAME_RENDER);
    add("<!-- <button></button> --><script>const html = '<button></button>';</script>");
    assert.deepEqual(nameless(), []);
  });
});

const FIXES = [
  "T12 | dark: color.focus on color.background is 1.00:1, below 3 | \"color.focus\" | use a focus colour whose contrast reaches 3:1, the WCAG 2.2 AA minimum for what is not text (1.4.11)",
  "T12 | dark: color.focus on color.background is 1.61:1, below 3 | \"color.focus\" | use a focus colour whose contrast reaches 3:1, the WCAG 2.2 AA minimum for what is not text (1.4.11)",
  "T12 | dark: color.focus on color.background is 2.96:1, below 3 | \"color.focus\" | use a focus colour whose contrast reaches 3:1, the WCAG 2.2 AA minimum for what is not text (1.4.11)",
  "T12 | light: color.focus on color.background is 1.61:1, below 3 | \"color.focus\" | use a focus colour whose contrast reaches 3:1, the WCAG 2.2 AA minimum for what is not text (1.4.11)",
  "T12 | light: color.focus on color.background is 2.96:1, below 3 | \"color.focus\" | use a focus colour whose contrast reaches 3:1, the WCAG 2.2 AA minimum for what is not text (1.4.11)",
  "V12 | button (.go): height 16px is below the 24px floor of web | \".go\" | give it at least 24px, the WCAG 2.2 AA minimum for a target (2.5.8)",
  "V12 | button (.go): inline-size 16px is below the 24px floor of web | \".go\" | give it at least 24px, the WCAG 2.2 AA minimum for a target (2.5.8)",
  "V12 | button (.go): width 16px is below the 24px floor of web | \".go\" | give it at least 24px, the WCAG 2.2 AA minimum for a target (2.5.8)",
  "V12 | button (.go): width 24px is below the 44px floor of mobile | \".go\" | give it at least 44px, the floor system.md sets",
  "V14 | line 19: <button> has no name a person can hear | \"<button>\" | give it a text or an aria-label, as WCAG 2.2 asks (4.1.2)",
  "V14 | line 28: <a> has no name a person can hear | \"<a href=\\\"/\\\">\" | give it a text or an aria-label, as WCAG 2.2 asks (4.1.2)",
  "V14 | line 28: <button> has no name a person can hear | \"<button aria-label=\\\"\\\">\" | give it a text or an aria-label, as WCAG 2.2 asks (4.1.2)",
  "V14 | line 28: <button> has no name a person can hear | \"<button class=\\\"x\\\">\" | give it a text or an aria-label, as WCAG 2.2 asks (4.1.2)",
  "V14 | line 28: <button> has no name a person can hear | \"<button>\" | give it a text or an aria-label, as WCAG 2.2 asks (4.1.2)",
];

describe("aidd-ui fixes of T12, V12 and V14", () => {
  it("pins the fix of every problem the cases above named", () => {
    assert.deepEqual(ledger.seen(), [...FIXES].sort());
  });
});
