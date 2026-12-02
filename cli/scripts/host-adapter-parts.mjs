// An adapter is its template with each `// @part <name>` line replaced by that part; the bundle joins the same parts at load.
import fs from "node:fs";
import path from "node:path";

const PART_LINE = /^\/\/ @part (\S+)$/mu;
const PARTS = "parts";
const PART_SUFFIX = ".js.txt";
const ADAPTER_SUFFIX = ".cjs";

export const partFile = (name) => `${PARTS}/${name}${PART_SUFFIX}`;

export const isTemplate = (name) => name.startsWith("host-");

export const adapterFile = (name) => `${name}${ADAPTER_SUFFIX}`;

export function templateOf(file) {
  const name = path.basename(file, ADAPTER_SUFFIX);
  return adapterFile(name) === path.basename(file) && isTemplate(name) ? name : undefined;
}

export function partNamesIn(runtime) {
  const parts = path.join(runtime, PARTS);
  if (!fs.existsSync(parts)) return [];
  return fs
    .readdirSync(parts)
    .filter((file) => file.endsWith(PART_SUFFIX))
    .map((file) => file.slice(0, -PART_SUFFIX.length))
    .sort();
}

export function splitTemplate(text) {
  return text.split(PART_LINE);
}

/** A part keeps the line break that closed the template's part line. */
export function partText(content) {
  return content.replace(/\n$/u, "");
}

const RUNTIME_FILE = /[\\/]hooks-runtime[\\/][^\\/]+$/;
const PART_FILE = /[\\/]hooks-runtime[\\/]parts[\\/][^\\/]+$/;

export const joinedHostAdapters = {
  name: "joined-host-adapters",
  setup(build) {
    build.onLoad({ filter: RUNTIME_FILE }, ({ path: adapter }) => {
      const name = templateOf(adapter);
      if (name === undefined) return undefined;
      const runtime = path.dirname(adapter);
      const template = path.join(runtime, partFile(name));
      const imports = [];
      const pieces = splitTemplate(fs.readFileSync(template, "utf8")).map((piece, index) => {
        if (index % 2 === 0) return JSON.stringify(piece);
        imports.push(`import part${index} from ${JSON.stringify(`./${partFile(piece)}`)};`);
        return `part${index}`;
      });
      return {
        contents: `${imports.join("\n")}\nexport default ${pieces.join(" + ")};\n`,
        loader: "js",
        resolveDir: runtime,
        watchFiles: [template],
      };
    });
    build.onLoad({ filter: PART_FILE }, ({ path: part }) => ({
      contents: partText(fs.readFileSync(part, "utf8")),
      loader: "text",
    }));
  },
};
