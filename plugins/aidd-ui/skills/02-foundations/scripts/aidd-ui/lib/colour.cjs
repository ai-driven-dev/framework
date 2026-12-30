// Any value outside the three notations tokens use reads as null: its pair goes unchecked.
const BYTE = 255;
const NUMBER = "(\\d*\\.?\\d+)";
const HEX = /^#([0-9a-f]{6}|[0-9a-f]{3})$/;
const BYTES = new RegExp(`^rgba?\\(\\s*${NUMBER}[\\s,]+${NUMBER}[\\s,]+${NUMBER}(?:\\s*[,/]\\s*${NUMBER})?\\s*\\)$`);
const SRGB = new RegExp(`^color\\(\\s*srgb\\s+${NUMBER}\\s+${NUMBER}\\s+${NUMBER}(?:\\s*/\\s*${NUMBER})?\\s*\\)$`);
const CLEAR = { r: 0, g: 0, b: 0, a: 0 };
const HEX_RADIX = 16;
const HEX_PAIR = 2;
// A short hex colour writes each channel with one digit, doubled to read it.
const SHORT_HEX_DIGITS = 3;
// Where each channel's pair starts in a full hex colour.
const HEX_CHANNEL_STARTS = [0, HEX_PAIR, 2 * HEX_PAIR];
// A notation's captures: the red, green and blue channels, then the alpha.
const FIRST_CHANNEL = 1;
const ALPHA = 4;
// WCAG 2 relative luminance: sRGB channels decoded to linear light, weighted by how bright each looks.
const SRGB_LINEAR_LIMIT = 0.04045;
const SRGB_LINEAR_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_GAMMA = 2.4;
const LUMINANCE_WEIGHTS = { r: 0.2126, g: 0.7152, b: 0.0722 };
// WCAG 2 contrast: the flare added to each luminance.
const FLARE = 0.05;

const opaque = (r, g, b, a) => ({ r, g, b, a: a === undefined ? 1 : Number(a) });

/** A colour as `{r, g, b, a}`, each from 0 to 1; null when its notation is not read. */
function parse(value) {
  const text = value.trim().toLowerCase();
  if (text === "transparent") return CLEAR;
  const hex = HEX.exec(text)?.[1];
  if (hex) {
    const full = hex.length === SHORT_HEX_DIGITS ? [...hex].map((digit) => digit + digit).join("") : hex;
    return opaque(...HEX_CHANNEL_STARTS.map((at) => parseInt(full.slice(at, at + HEX_PAIR), HEX_RADIX) / BYTE));
  }
  const bytes = BYTES.exec(text);
  if (bytes) return opaque(...bytes.slice(FIRST_CHANNEL, ALPHA).map((channel) => Number(channel) / BYTE), bytes[ALPHA]);
  const srgb = SRGB.exec(text);
  return srgb ? opaque(...srgb.slice(FIRST_CHANNEL, ALPHA).map(Number), srgb[ALPHA]) : null;
}

/** `top` laid over an opaque `behind`. */
const over = (top, behind) => ({ r: top.r * top.a + behind.r * (1 - top.a), g: top.g * top.a + behind.g * (1 - top.a), b: top.b * top.a + behind.b * (1 - top.a), a: 1 });

const linear = (channel) => (channel <= SRGB_LINEAR_LIMIT ? channel / SRGB_LINEAR_SLOPE : ((channel + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA);
const luminance = ({ r, g, b }) => LUMINANCE_WEIGHTS.r * linear(r) + LUMINANCE_WEIGHTS.g * linear(g) + LUMINANCE_WEIGHTS.b * linear(b);

/** The WCAG contrast ratio of two opaque colours, from 1 to 21. */
function contrast(first, second) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + FLARE) / (darker + FLARE);
}

module.exports = { parse, over, contrast };
