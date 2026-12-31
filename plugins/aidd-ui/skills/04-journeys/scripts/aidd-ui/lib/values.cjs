// Anything but a hex or rgb() colour, px or rem length, duration or lone var() is raw CSS.
const NUMBER = "[+-]?(?:\\d+\\.?\\d*|\\.\\d+)";
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = new RegExp(`^rgba?\\(\\s*(${NUMBER})(?:\\s*,\\s*|\\s+)(${NUMBER})(?:\\s*,\\s*|\\s+)(${NUMBER})(?:\\s*[,/]\\s*(${NUMBER}))?\\s*\\)$`, "i");
const LENGTH = new RegExp(`^(${NUMBER})(px|rem)$`);
const TIME = new RegExp(`^(${NUMBER})(ms|s)$`);
const LONE_VAR = /^var\(\s*(--[\w-]+)\s*\)$/;
const COLOUR_FUNCTION = /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i;
const FONT_STACK_ITEM = /^(?:"[^"]*"|'[^']*'|[A-Za-z_-][\w -]*)$/;
const GENERIC_FAMILIES = ["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "emoji", "math", "fangsong"];
// A bare number of a script is a px length when its key holds one of these.
const SIZE_WORDS = ["size", "radius", "space", "spacing"];
const WORD_SEPARATOR = "-";
const BYTE = 255;
const PRECISION = 4;
const HEX_RADIX = 16;
const HEX_PAIR = 2;
// A short hex colour writes each channel with one digit, doubled to read it.
const SHORT_HEX_DIGITS = 3;
// Where each channel's pair starts in a full hex colour, then where its alpha pair does.
const HEX_CHANNEL_STARTS = [0, HEX_PAIR, 2 * HEX_PAIR];
const OPAQUE_HEX_DIGITS = 6;
const ALPHA_HEX_DIGITS = 8;
// rgb()'s captures: the red, green and blue channels, then the alpha.
const FIRST_CHANNEL = 1;
const ALPHA = 4;
const WHITESPACE = /\s+/g;

const channel = (byte) => Number((byte / BYTE).toFixed(PRECISION));
const hex6 = (bytes) => `#${bytes.map((byte) => Math.round(byte).toString(HEX_RADIX).padStart(HEX_PAIR, "0")).join("")}`;

/** A colour as `{colorSpace, components, alpha?, hex?}`: an opaque one keeps its hex. */
function colour(bytes, alpha, hex) {
  const value = { colorSpace: "srgb", components: bytes.map(channel) };
  if (alpha < 1) return { ...value, alpha };
  return { ...value, hex: hex ?? hex6(bytes) };
}

function fromHex(digits) {
  const full = digits.length === SHORT_HEX_DIGITS ? [...digits].map((digit) => digit + digit).join("") : digits;
  const bytes = HEX_CHANNEL_STARTS.map((at) => parseInt(full.slice(at, at + HEX_PAIR), HEX_RADIX));
  const alpha = full.length === ALPHA_HEX_DIGITS ? channel(parseInt(full.slice(OPAQUE_HEX_DIGITS), HEX_RADIX)) : 1;
  return colour(bytes, alpha, `#${full.slice(0, OPAQUE_HEX_DIGITS).toLowerCase()}`);
}

/** Whether a value is a font family list: names, quoted or not, ending the way CSS lets it. */
function isFontStack(value) {
  const items = value.split(",").map((item) => item.trim());
  return items.every((item) => FONT_STACK_ITEM.test(item)) && items.some((item) => GENERIC_FAMILIES.includes(item));
}

function fromCss(text) {
  const css = text.trim().replace(WHITESPACE, " ");
  const alias = LONE_VAR.exec(css);
  if (alias) return { kind: "alias", alias: alias[1], css };
  const hex = HEX.exec(css);
  if (hex) return { kind: "value", type: "color", value: fromHex(hex[1]), css };
  const rgb = RGB.exec(css);
  if (rgb) return { kind: "value", type: "color", value: colour(rgb.slice(FIRST_CHANNEL, ALPHA).map(Number), rgb[ALPHA] === undefined ? 1 : Number(rgb[ALPHA])), css };
  for (const [pattern, type] of [[LENGTH, "dimension"], [TIME, "duration"]]) {
    const measure = pattern.exec(css);
    if (measure) return { kind: "value", type, value: { value: Number(measure[1]), unit: measure[2] }, css };
  }
  if (COLOUR_FUNCTION.test(css)) return { kind: "raw", type: "color", raw: css, css };
  return isFontStack(css) ? { kind: "raw", type: "fontFamily", raw: css, css } : { kind: "raw", raw: css, css };
}

function fromNumber(name, number) {
  const measure = name.split(WORD_SEPARATOR).some((word) => SIZE_WORDS.includes(word));
  return measure ? { kind: "value", type: "dimension", value: { value: number, unit: "px" }, css: `${number}px` } : { kind: "value", type: "number", value: number, css: String(number) };
}

module.exports = { fromCss, fromNumber };
