// Each coded screen's captures beside its design drawn at the same size, for the assistant to compare.
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { required, text, UI_DIR } = require("./project.cjs");
const { list } = require("./markdown.cjs");
const { placed, fm } = require("./model.cjs");
const { parseLink } = require("./code.cjs");
const { cssFileOf } = require("./tokens.cjs");
const { renderOf } = require("./renders.cjs");
const { stateDocument, isCoded } = require("./showcase.cjs");
const { withBrowser } = require("./look.cjs");

const PNG_HEAD = /^89504e470d0a1a0a[0-9a-f]{8}49484452/;
const PNG_HEAD_BYTES = 24;
const WIDTH_AT = 16;
const HEIGHT_AT = 20;

/** The size of a PNG file, read in its header, or null when it holds none. */
function sizeOf(file) {
  const head = fs.readFileSync(file).subarray(0, PNG_HEAD_BYTES);
  if (head.length < PNG_HEAD_BYTES || !PNG_HEAD.test(head.toString("hex"))) return null;
  return { width: head.readUInt32BE(WIDTH_AT), height: head.readUInt32BE(HEIGHT_AT) };
}

/** Where the code of a screen is, without its version. */
const codeOf = (record) => list(fm(record).code).map(parseLink).filter(Boolean).map(({ target, name }) => (name === null ? target : `${target}#${name}`)).join(", ");

/** For each state of each screen whose code is at its version: its capture beside its design drawn at that size, else its capture as missing. One no picture came from is `failed`. */
function compare(root, options) {
  const project = required(root);
  const base = fs.realpathSync(root);
  const states = placed(project).filter(isCoded).flatMap((record) => list(fm(record).states).map((state) => {
    const { id, version } = fm(record);
    return { record, state, capture: `${UI_DIR}/${record.folder}/${id}.${state}@${version}.png` };
  }));
  const named = ({ record, state, capture }) => ({ screen: fm(record).id, state, capture });
  const isTaken = ({ capture }) => fs.existsSync(path.join(base, capture));
  const taken = states.filter(isTaken);
  const pairs = [];
  const failed = [];
  if (taken.length) {
    const stylesheet = path.join(base, cssFileOf(project));
    const tokens = fs.existsSync(stylesheet) ? fs.readFileSync(stylesheet, "utf8") : null;
    withBrowser((shoot, folder) => {
      for (const each of taken) {
        const { record, state, capture } = each;
        const size = sizeOf(path.join(base, capture));
        const render = text(project, renderOf(record));
        const design = path.join(folder, `${path.basename(capture, ".png")}.design.png`);
        const page = path.join(folder, "page.html");
        const from = pathToFileURL(path.join(base, path.dirname(renderOf(record)), path.sep)).href;
        if (size && render) fs.writeFileSync(page, stateDocument(render, tokens, state, false).replace(/<head>/i, () => `<head><base href="${from}">`));
        if (size && render && shoot(page, design, size.width, size.height)) pairs.push({ ...named(each), code: codeOf(record), design });
        else failed.push(named(each));
        fs.rmSync(page, { force: true });
      }
    }, options);
  }
  return { pairs, missing: states.filter((each) => !isTaken(each)).map(named), failed };
}

module.exports = { compare };
